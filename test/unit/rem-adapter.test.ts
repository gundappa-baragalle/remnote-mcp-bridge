/**
 * Tests for RemNote API Adapter
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RemType, BuiltInPowerupCodes, RichTextElementInterface } from '@remnote/plugin-sdk';
import { RemAdapter } from '../../src/api/rem-adapter';
import { MockRemNotePlugin, MockRem } from '../helpers/mocks';

describe('RemAdapter', () => {
  let plugin: MockRemNotePlugin;
  let adapter: RemAdapter;

  beforeEach(() => {
    plugin = new MockRemNotePlugin();
    adapter = new RemAdapter(plugin as never, {
      acceptWriteOperations: true,
      acceptReplaceOperation: false,
      autoTagEnabled: true,
      autoTagRemId: '',
      journalPrefix: '',
      journalTimestamp: true,
      wsUrl: 'ws://localhost:3002',
      defaultParentId: '',
    });
  });

  describe('Settings management', () => {
    it('should initialize with default settings', () => {
      const settings = adapter.getSettings();
      expect(settings.acceptWriteOperations).toBe(true);
      expect(settings.acceptReplaceOperation).toBe(false);
      expect(settings.autoTagEnabled).toBe(true);
      expect(settings.autoTagRemId).toBe('');
      expect(settings.journalPrefix).toBe('');
    });

    it('should update settings', () => {
      adapter.updateSettings({ autoTagEnabled: false, autoTagRemId: 'custom-tag-rem-id' });
      const settings = adapter.getSettings();
      expect(settings.autoTagEnabled).toBe(false);
      expect(settings.autoTagRemId).toBe('custom-tag-rem-id');
    });
  });

  describe('createNote', () => {
    it('should reject create when write operations are disabled', async () => {
      adapter.updateSettings({ acceptWriteOperations: false });

      await expect(
        adapter.createNote({
          title: 'Blocked note',
        })
      ).rejects.toThrow('Write operations are disabled in Automation Bridge settings');
    });

    it('should reject if no title and no content provided', async () => {
      await expect(adapter.createNote({})).rejects.toThrow(
        'create_note requires either title or content'
      );
    });

    it('should create a basic note', async () => {
      const result = await adapter.createNote({
        title: 'Test Note',
      });

      expect(result.remIds[0]).toBeDefined();
      expect(result.titles[0]).toBe('Test Note');
      expect(result.rootRemId).toBe(result.remIds[0]);
      expect(result.parentRemIds).toEqual([null]);
      expect(plugin.rem.createSingleRemWithMarkdown).toHaveBeenCalled();
    });

    it('should return rootRemId and parentRemIds for nested markdown created under a title', async () => {
      const parent = plugin.addTestRem('note_parent_1', 'Container');
      const result = await adapter.createNote({
        title: 'Quiz Root',
        parentId: parent._id,
        content: '- Child A\n  - Grandchild A1\n- Child B',
      });

      expect(result.rootRemId).toBe(result.remIds[0]);
      expect(result.parentRemIds).toHaveLength(result.remIds.length);
      expect(result.parentRemIds[0]).toBe(parent._id);
      expect(result.parentRemIds[1]).toBe(result.rootRemId);
      const childAId = result.remIds[1];
      const grandChildIdx = result.titles.findIndex((t) => t === 'Grandchild A1');
      if (grandChildIdx >= 0) {
        expect(result.parentRemIds[grandChildIdx]).toBe(childAId);
      }
    });

    it('should create normalized, deduplicated Unicode aliases on the title Rem', async () => {
      const result = await adapter.createNote({
        title: 'Original Title',
        aliases: [
          ' Original   Title ',
          ' Pôvodný   názov ',
          'Pôvodný názov',
          '원래 제목',
          'العنوان الأصلي',
        ],
      });

      const readResult = await adapter.readNote({ remId: result.remIds[0], view: 'full' });
      expect(readResult.title).toBe('Original Title');
      expect(readResult.aliases).toEqual(['Pôvodný názov', '원래 제목', 'العنوان الأصلي']);
    });

    it('should reject aliases for content-only creation', async () => {
      await expect(
        adapter.createNote({ content: '- One\n- Two', aliases: ['Ambiguous Alias'] })
      ).rejects.toThrow('aliases requires title so the alias target is unambiguous');
    });

    it('should reject invalid or empty create aliases before creating a note', async () => {
      await expect(
        adapter.createNote({
          title: 'Bad Aliases',
          aliases: ['   '],
        })
      ).rejects.toThrow('aliases must not contain empty aliases');

      await expect(
        adapter.createNote({
          title: 'Bad Aliases',
          aliases: 'not-an-array',
        } as unknown as Parameters<typeof adapter.createNote>[0])
      ).rejects.toThrow('aliases must be an array of strings');

      expect(plugin.rem.createSingleRemWithMarkdown).not.toHaveBeenCalled();
    });

    it('should create the title Rem as a document when asDocument is true', async () => {
      const result = await adapter.createNote({
        title: 'Document Root',
        content: 'Child line',
        asDocument: true,
      });

      const root = await plugin.rem.findOne(result.remIds[0]);
      expect(root).toBeDefined();
      expect(await root!.isDocument()).toBe(true);

      const readResult = await adapter.readNote({ remId: result.remIds[0] });
      expect(readResult.remType).toBe('document');

      const children = await root!.getChildrenRem();
      expect(children).toHaveLength(1);
      expect(await children[0].isDocument()).toBe(false);
    });

    it('should reject asDocument for content-only creation', async () => {
      await expect(
        adapter.createNote({
          content: 'Document Root\n  Child',
          asDocument: true,
        })
      ).rejects.toThrow('asDocument requires title so the document root is unambiguous');
    });

    it('should create a note with title and markdown content', async () => {
      const result = await adapter.createNote({
        title: 'Test Note',
        content: 'Line 1\nLine 2\nLine 3',
      });

      expect(result.remIds[0]).toBeDefined();
      const rem = await plugin.rem.findOne(result.remIds[0]);
      expect(rem).toBeDefined();

      const children = await rem!.getChildrenRem();
      expect(children).toHaveLength(3);
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalled();
    });

    it('should create a note with parent', async () => {
      plugin.addTestRem('parent_1', 'Parent');

      const result = await adapter.createNote({
        title: 'Child Note',
        parentId: 'parent_1',
      });

      const childRem = await plugin.rem.findOne(result.remIds[0]);
      expect(childRem).toBeDefined();
    });

    it('should add custom tag Rem IDs without name lookup', async () => {
      const result = await adapter.createNote({
        title: 'Tagged Note',
        tagRemIds: ['tag-rem-id-1', 'tag-rem-id-2'],
      });

      const rem = await plugin.rem.findOne(result.remIds[0]);
      expect(rem).toBeDefined();
      expect(rem!.getTags()).toEqual(['tag-rem-id-1', 'tag-rem-id-2']);
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
    });

    it('should reject non-array create tag IDs before creating a note', async () => {
      await expect(
        adapter.createNote({
          title: 'Bad Tagged Note',
          tagRemIds: 'tag-rem-id',
        } as unknown as Parameters<typeof adapter.createNote>[0])
      ).rejects.toThrow('tagRemIds must be an array of strings');

      const created = await plugin.rem.findByName(['Bad Tagged Note'], null);
      expect(created).toBeNull();
    });

    it('should add auto-tag Rem ID when enabled', async () => {
      adapter.updateSettings({ autoTagEnabled: true, autoTagRemId: 'auto-tag-rem-id' });

      const result = await adapter.createNote({
        title: 'Auto Tagged Note',
      });

      const rem = await plugin.rem.findOne(result.remIds[0]);
      expect(rem).toBeDefined();
      expect(rem!.getTags()).toEqual(['auto-tag-rem-id']);
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
    });

    it('should not add auto-tag when disabled', async () => {
      adapter.updateSettings({ autoTagEnabled: false });

      const result = await adapter.createNote({
        title: 'Untagged Note',
        tagRemIds: [],
      });

      const rem = await plugin.rem.findOne(result.remIds[0]);
      expect(rem).toBeDefined();
      expect(rem!.getTags()).toHaveLength(0);
    });

    it('should use default parent from settings', async () => {
      plugin.addTestRem('default_parent', 'Default Parent');
      adapter.updateSettings({ defaultParentId: 'default_parent' });

      const result = await adapter.createNote({
        title: 'Note with default parent',
      });

      expect(result.remIds[0]).toBeDefined();
      const rem = await plugin.rem.findOne(result.remIds[0]);
      expect(rem).toBeDefined();
      const parentRem = await rem!.getParentRem();
      expect(parentRem).toBeDefined();
      expect(parentRem!._id).toBe('default_parent');
    });

    it('should create a note with only plain text content with default parent from settings', async () => {
      plugin.addTestRem('default_parent', 'Default Parent');
      adapter.updateSettings({ defaultParentId: 'default_parent' });
      const result = await adapter.createNote({
        content: 'Just some plain text',
      });

      expect(result.remIds[0]).toBeDefined();
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalledWith(
        'dummy\n  Just some plain text',
        expect.anything()
      );
    });

    it('should create a note with only markdown content with default parent from settings', async () => {
      plugin.addTestRem('default_parent', 'Default Parent');
      adapter.updateSettings({ defaultParentId: 'default_parent' });
      const result = await adapter.createNote({
        content: 'Line 1\nLine 2\nLine 3',
      });

      expect(result.remIds).toBeDefined();
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalled();
      expect(result.remIds).toHaveLength(3);
    });

    it('should preserve top-level structure for content-only create without parent', async () => {
      const top = plugin.addTestRem('top_level', 'Top Level');
      const child = plugin.addTestRem('child_level', 'Child Level');
      await child.setParent(top);
      const dummyRoot = plugin.addTestRem('dummy_root', 'dummy');
      plugin.rem.createTreeWithMarkdown.mockResolvedValueOnce([dummyRoot, top, child]);

      const result = await adapter.createNote({
        content: '1. Top Level\n  - Child Level',
      });

      expect(result.remIds).toEqual(['top_level', 'child_level']);
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalledWith(
        'dummy\n  1. Top Level\n    - Child Level',
        ''
      );
      expect(await top.getParentRem()).toBeUndefined();
      expect((await child.getParentRem())?._id).toBe('top_level');
    });

    it('should skip empty content lines', async () => {
      const result = await adapter.createNote({
        title: 'Test',
        content: 'Line 1\n\n\nLine 2\n  \n',
      });

      expect(result.remIds).toBeDefined();
      expect(result.remIds).toHaveLength(3);
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalledWith(
        'dummy\n  Line 1\n  Line 2',
        result.remIds[0]
      );
    });

    it('should support markdown in title', async () => {
      const result = await adapter.createNote({
        title: 'Note with [Link](url)',
      });

      expect(result.titles[0]).toBe('Note with [Link](url)');
      expect(plugin.rem.createSingleRemWithMarkdown).toHaveBeenCalledWith(
        'Note with [Link](url)',
        expect.anything()
      );
    });

    it('should create exact Rem references from id tokens in title and content', async () => {
      plugin.addTestRem('ref_token_target', 'Referenced Target');

      const result = await adapter.createNote({
        title: 'Links to [[id:ref_token_target]]',
        content: 'Child links to [[id:ref_token_target]]',
      });

      const rootRem = await plugin.rem.findOne(result.remIds[0]);
      expect(rootRem!.text).toEqual(['Links to ', { i: 'q', _id: 'ref_token_target' }]);

      const children = await rootRem!.getChildrenRem();
      expect(children[0].text).toEqual(['Child links to ', { i: 'q', _id: 'ref_token_target' }]);
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalledWith(
        'dummy\n  Child links to rnbridgeidrefplaceholder0',
        result.remIds[0]
      );
    });

    it('should reject missing id-token references before creating title Rems', async () => {
      await expect(
        adapter.createNote({
          title: 'Should not be created',
          content: 'Missing [[id:missing_ref_token_target]]',
        })
      ).rejects.toThrow('Reference note not found: missing_ref_token_target');

      expect(plugin.rem.createSingleRemWithMarkdown).not.toHaveBeenCalled();
      expect(plugin.rem.createTreeWithMarkdown).not.toHaveBeenCalled();
    });

    it('should patch id-token references in created back text', async () => {
      plugin.addTestRem('back_ref_target', 'Back Target');
      const dummyRoot = plugin.addTestRem('back_dummy', 'dummy');
      const child = plugin.addTestRem('back_child', 'Front');
      child.backText = ['Answer ', 'rnbridgeidrefplaceholder0'];
      plugin.rem.createTreeWithMarkdown.mockResolvedValueOnce([dummyRoot, child]);

      await adapter.createNote({
        content: 'Front >> Answer [[id:back_ref_target]]',
      });

      expect(child.backText).toEqual(['Answer ', { i: 'q', _id: 'back_ref_target' }]);
    });

    it('should use createSingleRemWithMarkdown for single-line content', async () => {
      const result = await adapter.createNote({
        title: 'Title',
        content: 'Single line [link](url)',
      });

      expect(result.remIds).toHaveLength(2);
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalledWith(
        'dummy\n  Single line [link](url)',
        result.remIds[0]
      );
    });

    it('should create md tree attached to a new title rem', async () => {
      const result = await adapter.createNote({
        title: 'Flashcard Tree',
        content: [
          `  - Basic Forward >> Answer`,
          `  - Basic Backward << Answer`,
          `  - Two-way :: Answer`,
          `  - Disabled >- Answer`,
          `  - Cloze with {{hidden}}{({hint text})} text`,
          `  - Concept :: Definition`,
          `  - Concept Forward :> Definition`,
          `  - Concept Backward :< Definition`,
          `  - Descriptor ;; Detail`,
          `  - Multi-line >>>`,
          `    - Card Item 1`,
          `    - Card Item 2`,
          `  - List-answer >>1.`,
          `    - First list item`,
          `    - Second list item`,
          `  - Multiple-choice >>A)`,
          `    - Correct option`,
          `    - Wrong option`,
        ].join('\n'),
      });

      expect(result.remIds[0]).toBeDefined();
      expect(result.remIds).toHaveLength(19);
      expect(result.titles[0]).toBe('Flashcard Tree');
      const rootRem = await plugin.rem.findOne(result.remIds[0]);
      expect(rootRem!.text).toEqual(['Flashcard Tree']);
      const expectedContent = [
        `  - Basic Forward >> Answer`,
        `  - Basic Backward << Answer`,
        `  - Two-way :: Answer`,
        `  - Disabled >- Answer`,
        `  - Cloze with {{hidden}}{({hint text})} text`,
        `  - Concept :: Definition`,
        `  - Concept Forward :> Definition`,
        `  - Concept Backward :< Definition`,
        `  - Descriptor ;; Detail`,
        `  - Multi-line >>>`,
        `    - Card Item 1`,
        `    - Card Item 2`,
        `  - List-answer >>1.`,
        `    - First list item`,
        `    - Second list item`,
        `  - Multiple-choice >>A)`,
        `    - Correct option`,
        `    - Wrong option`,
      ].join('\n');
      const dummyContent = `dummy\n${expectedContent
        .split('\n')
        .map((l) => '  ' + l)
        .join('\n')}`;
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalledWith(dummyContent, rootRem!._id);
    });

    it('should apply tags only to root when title exists', async () => {
      const result = await adapter.createNote({
        title: 'Tagged Root',
        content: '- Child 1\n- Child 2',
        tagRemIds: ['tag_id_1'],
      });

      const rootRemId = result.remIds[0];
      const rootRem = await plugin.rem.findOne(rootRemId);
      expect(rootRem!.getTags()).toContain('tag_id_1');

      // Children should NOT have tags
      const childIds = result.remIds!.filter((id) => id !== rootRemId);
      for (const id of childIds) {
        const rem = await plugin.rem.findOne(id);
        expect(rem!.getTags()).not.toContain('tag_id_1');
      }
    });

    it('should apply tags only to top-level rems when title is missing', async () => {
      // Setup mock: top-level rems have parentId = '' (root)
      const top1 = plugin.addTestRem('top1', 'Top 1');
      const top2 = plugin.addTestRem('top2', 'Top 2');
      const nested = plugin.addTestRem('nested', 'Nested');
      await nested.setParent(top1);

      const dummyRoot = plugin.addTestRem('dummy', 'dummy');
      plugin.rem.createTreeWithMarkdown.mockResolvedValueOnce([dummyRoot, top1, top2, nested]);

      await adapter.createNote({
        content: '- Top 1\n  - Nested\n- Top 2',
        tagRemIds: ['tag_id_2'],
      });

      expect(top1.getTags()).toContain('tag_id_2');
      expect(top2.getTags()).toContain('tag_id_2');
      expect(nested.getTags()).not.toContain('tag_id_2');
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
    });

    it('should correctly parse ordered lists as the first line using plain dummy root', async () => {
      const top1 = plugin.addTestRem('top1', '1. Item 1');
      const dummyRoot = plugin.addTestRem('dummy', 'dummy');
      plugin.rem.createTreeWithMarkdown.mockResolvedValueOnce([dummyRoot, top1]);

      await adapter.createNote({
        content: '1. Item 1',
      });

      // Verify dummy root was plain 'dummy' and content was indented
      expect(plugin.rem.createTreeWithMarkdown).toHaveBeenCalledWith(
        'dummy\n  1. Item 1',
        expect.anything()
      );
    });
  });

  describe('appendJournal', () => {
    it('should reject journal append when write operations are disabled', async () => {
      adapter.updateSettings({ acceptWriteOperations: false });

      await expect(
        adapter.appendJournal({
          content: 'Blocked entry',
        })
      ).rejects.toThrow('Write operations are disabled in Automation Bridge settings');
    });

    it('should append to daily document with timestamp', async () => {
      const result = await adapter.appendJournal({
        content: 'Journal entry',
        timestamp: true,
      });

      expect(result.remIds).toBeDefined();
      expect(result.titles[0]).toContain('Journal entry');
      // Matches [ followed by optional non-digits (like '下午') then the time
      expect(result.titles[0]).toMatch(/^\[[^0-9]*?\d{1,2}:\d{2}:\d{2}/);
    });

    it('should append markdown tree with timestamp title to daily document when timestamp is enabled', async () => {
      const result = await adapter.appendJournal({
        content: 'Bullet 1\n- Bullet 2\n- Bullet 3',
        timestamp: true,
      });

      expect(result.remIds).toBeDefined();
      // Matches [ followed by optional non-digits (like '下午') then the time
      expect(result.titles[0]).toMatch(/^\[[^0-9]*?\d{1,2}:\d{2}:\d{2}/);
      expect(result.titles[0]).toMatch(/\[[^0-9]*?\d{1,2}:\d{2}:\d{2}/); // Timestamp pattern

      const rem = await plugin.rem.findOne(result.remIds[0]);
      const children = await rem!.getChildrenRem();
      expect(children).toBeDefined();
      expect(children).toHaveLength(3);
      expect(children.map((c) => c.text?.[0])).toEqual(['Bullet 1', 'Bullet 2', 'Bullet 3']);
    });

    it('should append without timestamp when disabled', async () => {
      const result = await adapter.appendJournal({
        content: 'No timestamp entry',
        timestamp: false,
      });

      expect(result.titles[0]).toBe('No timestamp entry');
      expect(result.titles[0]).not.toMatch(/\[\d{1,2}:\d{2}:\d{2}/);
    });

    it('should use settings for timestamp default', async () => {
      adapter.updateSettings({ journalTimestamp: false });

      const result = await adapter.appendJournal({
        content: 'Entry with setting default',
      });

      expect(result.titles[0]).not.toMatch(/\[\d{1,2}:\d{2}:\d{2}/);
    });

    it('should use custom journal prefix', async () => {
      adapter.updateSettings({ journalPrefix: '[AI]' });

      const result = await adapter.appendJournal({
        content: 'Custom prefix entry',
      });

      expect(result.titles[0]).toContain('[AI]');
      expect(result.titles[0]).not.toMatch(/^ /);
    });

    it('should append journal entries with exact Rem references from id tokens', async () => {
      plugin.addTestRem('journal_ref_target', 'Journal Target');

      const result = await adapter.appendJournal({
        content: 'Journal [[id:journal_ref_target]]',
        timestamp: false,
      });

      const rem = await plugin.rem.findOne(result.remIds[0]);
      expect(rem!.text).toEqual(['Journal ', { i: 'q', _id: 'journal_ref_target' }]);
    });

    it('should reject missing journal id-token references before daily document lookup', async () => {
      await expect(
        adapter.appendJournal({
          content: 'Journal [[id:missing_journal_ref_target]]',
        })
      ).rejects.toThrow('Reference note not found: missing_journal_ref_target');

      expect(plugin.date.getDailyDoc).not.toHaveBeenCalled();
    });

    it('should tag top-level journal Rems by exact Rem ID', async () => {
      const result = await adapter.appendJournal({
        content: 'Top entry\n  - Nested entry',
        timestamp: false,
        tagRemIds: ['journal-tag-rem-id'],
      });

      const topRem = await plugin.rem.findOne(result.remIds[0]);
      const nestedRem = await plugin.rem.findOne(result.remIds[1]);

      expect(topRem!.getTags()).toEqual(['journal-tag-rem-id']);
      expect(nestedRem!.getTags()).toEqual([]);
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
    });

    it('should reject non-array journal tag IDs before creating an entry', async () => {
      const dailyDoc = await plugin.date.getDailyDoc(new Date());
      const childrenBefore = await dailyDoc!.getChildrenRem();

      await expect(
        adapter.appendJournal({
          content: 'Bad journal tag entry',
          tagRemIds: 'journal-tag-rem-id',
        } as unknown as Parameters<typeof adapter.appendJournal>[0])
      ).rejects.toThrow('tagRemIds must be an array of strings');

      const childrenAfter = await dailyDoc!.getChildrenRem();
      expect(childrenAfter).toHaveLength(childrenBefore.length);
    });

    it('should tag the journal wrapper Rem by exact Rem ID when prefix creates one', async () => {
      adapter.updateSettings({ journalPrefix: '[AI]' });

      const result = await adapter.appendJournal({
        content: 'Line 1\nLine 2\nLine 3',
        timestamp: true,
        tagRemIds: ['journal-wrapper-tag-rem-id'],
      });

      const wrapperRem = await plugin.rem.findOne(result.remIds[0]);
      const childRem = await plugin.rem.findOne(result.remIds[1]);

      expect(wrapperRem!.getTags()).toEqual(['journal-wrapper-tag-rem-id']);
      expect(childRem!.getTags()).toEqual([]);
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
    });

    it('should strip blank lines when timestamp is prepended to a short journal entry', async () => {
      const result = await adapter.appendJournal({
        content: 'Line 1\n\nLine 2',
        timestamp: true,
      });

      const passedMarkdown = plugin.rem.createTreeWithMarkdown.mock.calls.at(-1)?.[0] as string;
      expect(passedMarkdown).not.toContain('\n  \n');
      expect(result.remIds.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('search', () => {
    beforeEach(() => {
      plugin.addTestRem('rem_1', 'First note');
      plugin.addTestRem('rem_2', 'Second note');
      plugin.addTestRem('rem_3', 'Third note');
    });

    it('should search and return results', async () => {
      const result = await adapter.search({
        query: 'note',
        limit: 10,
      });

      expect(result.results).toBeDefined();
      expect(Array.isArray(result.results)).toBe(true);
      expect(result.results.length).toBeGreaterThan(0);
    });

    it('should respect result limit', async () => {
      const result = await adapter.search({
        query: 'note',
        limit: 2,
      });

      expect(result.results.length).toBeLessThanOrEqual(2);
    });

    it('should reject non-positive search limits', async () => {
      await expect(adapter.search({ query: 'note', limit: 0 })).rejects.toThrow(
        'Search limit must be a positive integer'
      );
    });

    it('should use default limit when not specified', async () => {
      const result = await adapter.search({
        query: 'note',
      });

      expect(result.results).toBeDefined();
    });

    it('should include headline in results', async () => {
      const result = await adapter.search({
        query: 'note',
        limit: 10,
      });

      expect(result.results[0].headline).toBe('First note');
    });

    it('should preserve inline Rem references in search titles', async () => {
      plugin.clearTestData();
      plugin.addTestRem('search_ref_target', 'Referenced Search Note');
      const rem = plugin.addTestRem('search_ref_source', '');
      rem.text = ['See ', { i: 'q', _id: 'search_ref_target' }, ' today'] as unknown as string[];
      plugin.search.search.mockResolvedValueOnce([rem]);

      const result = await adapter.search({ query: 'See' });

      expect(result.results[0].title).toBe('See [[Referenced Search Note]] today');
      expect(result.results[0].headline).toBe('See [[Referenced Search Note]] today');
      expect(result.results[0].inlineRefs).toEqual([
        {
          text: 'Referenced Search Note',
          targetRemId: 'search_ref_target',
          kind: 'rem',
        },
      ]);
    });

    it('should include parent context in search results when parent exists', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_parent_ctx', 'Parent context note');
      const child = plugin.addTestRem('search_child_ctx', 'Child note');
      await child.setParent(parent);

      plugin.search.search.mockResolvedValueOnce([child]);

      const result = await adapter.search({
        query: 'Child',
      });

      expect(result.results[0].parentRemId).toBe('search_parent_ctx');
      expect(result.results[0].parentTitle).toBe('Parent context note');
    });

    it('should include parent-first ancestors in search results when requested', async () => {
      plugin.clearTestData();
      const root = plugin.addTestRem('search_ancestor_root', 'Root');
      const parent = plugin.addTestRem('search_ancestor_parent', 'Parent');
      const child = plugin.addTestRem('search_ancestor_child', 'Child');
      await parent.setParent(root);
      await child.setParent(parent);

      plugin.search.search.mockResolvedValueOnce([child]);

      const result = await adapter.search({
        query: 'Child',
        ancestorDepth: 1,
      });

      expect(result.results[0].ancestors).toEqual([
        { remId: 'search_ancestor_parent', title: 'Parent', remType: 'text' },
      ]);
      expect(result.results[0].ancestorsTruncated).toBe(true);
    });

    it('should omit ancestors in search results when ancestorDepth is zero', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_no_ancestor_parent', 'Parent');
      const child = plugin.addTestRem('search_no_ancestor_child', 'Child');
      await child.setParent(parent);

      plugin.search.search.mockResolvedValueOnce([child]);

      const result = await adapter.search({
        query: 'Child',
        ancestorDepth: 0,
      });

      expect(result.results[0].ancestors).toBeUndefined();
      expect(result.results[0].ancestorsTruncated).toBeUndefined();
    });

    it('should omit parent context in search results for top-level rems', async () => {
      plugin.clearTestData();
      const rem = plugin.addTestRem('search_root_ctx', 'Top level');
      plugin.search.search.mockResolvedValueOnce([rem]);

      const result = await adapter.search({
        query: 'Top',
      });

      expect(result.results[0].parentRemId).toBeUndefined();
      expect(result.results[0].parentTitle).toBeUndefined();
    });

    it('should include content when contentMode is markdown', async () => {
      const parentRem = plugin.addTestRem('parent_search', 'Parent');
      const childRem = new MockRem('child_search', 'Child content');
      await childRem.setParent(parentRem);

      const result = await adapter.search({
        query: 'Parent',
        contentMode: 'markdown',
      });

      const parentResult = result.results.find((r) => r.remId === 'parent_search');
      if (parentResult) {
        expect(parentResult.content).toBeDefined();
        expect(parentResult.content).toContain('Child content');
        expect(parentResult.contentProperties).toBeDefined();
      }
    });

    it('should include structured child content when contentMode is structured', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_struct_parent', 'Parent');
      plugin.addTestRem('search_struct_ref_target', 'Linked Child Target');
      const child = new MockRem('search_struct_child', 'Child');
      child.text = [
        'Child links ',
        { i: 'q', _id: 'search_struct_ref_target' },
      ] as unknown as string[];
      const grandchild = new MockRem('search_struct_grandchild', 'Grandchild');
      await child.setParent(parent);
      await grandchild.setParent(child);

      plugin.search.search.mockResolvedValueOnce([parent]);

      const result = await adapter.search({
        query: 'Parent',
        contentMode: 'structured',
        depth: 2,
      });

      expect(result.results[0].content).toBeUndefined();
      expect(result.results[0].contentProperties).toBeUndefined();
      expect(result.results[0].contentStructured).toEqual([
        {
          remId: 'search_struct_child',
          title: 'Child links [[Linked Child Target]]',
          headline: 'Child links [[Linked Child Target]]',
          inlineRefs: [
            {
              text: 'Linked Child Target',
              targetRemId: 'search_struct_ref_target',
              kind: 'rem',
            },
          ],
          remType: 'text',
          children: [
            {
              remId: 'search_struct_grandchild',
              title: 'Grandchild',
              headline: 'Grandchild',
              remType: 'text',
            },
          ],
        },
      ]);
    });

    it('should omit empty children arrays and trim trailing empty text leaf in structured content', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_struct_trim_parent', 'Parent');
      const child1 = new MockRem('search_struct_trim_child1', 'Child 1');
      const emptyTail = new MockRem('search_struct_trim_empty', '');
      await child1.setParent(parent);
      await emptyTail.setParent(parent);

      plugin.search.search.mockResolvedValueOnce([parent]);

      const result = await adapter.search({
        query: 'Parent',
        contentMode: 'structured',
        depth: 1,
      });

      expect(result.results[0].contentStructured).toEqual([
        {
          remId: 'search_struct_trim_child1',
          title: 'Child 1',
          headline: 'Child 1',
          remType: 'text',
        },
      ]);
    });

    it('should default search markdown depth to 1 level', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_depth_default_parent', 'Parent');
      const child = new MockRem('search_depth_default_child', 'Child');
      const grandchild = new MockRem('search_depth_default_grandchild', 'Grandchild');
      await child.setParent(parent);
      await grandchild.setParent(child);

      plugin.search.search.mockResolvedValueOnce([parent]);

      const result = await adapter.search({
        query: 'Parent',
        contentMode: 'markdown',
      });

      const item = result.results[0];
      expect(item.content).toContain('Child');
      expect(item.content).not.toContain('Grandchild');
    });

    it('should not include content when contentMode is none', async () => {
      const result = await adapter.search({
        query: 'note',
        contentMode: 'none',
      });

      expect(result.results[0].content).toBeUndefined();
      expect(result.results[0].contentStructured).toBeUndefined();
      expect(result.results[0].contentProperties).toBeUndefined();
    });

    it('should default contentMode to none for search', async () => {
      const result = await adapter.search({
        query: 'note',
      });

      expect(result.results[0].content).toBeUndefined();
    });

    it('should extract plain text from RichText', async () => {
      const result = await adapter.search({
        query: 'note',
      });

      expect(result.results[0].title).toBe('First note');
      expect(result.results[0]).not.toHaveProperty('preview');
    });

    it('should deduplicate results by remId preserving first occurrence', async () => {
      const { MockRem: MockRemClass } = await import('../helpers/mocks');
      const dup = new MockRemClass('rem_1', 'First note duplicate');

      // Override search to return duplicates
      plugin.search.search.mockResolvedValueOnce([
        (await plugin.rem.findOne('rem_1')) as MockRem,
        (await plugin.rem.findOne('rem_2')) as MockRem,
        dup, // duplicate rem_1
        (await plugin.rem.findOne('rem_3')) as MockRem,
      ]);

      const result = await adapter.search({
        query: 'note',
      });

      const ids = result.results.map((r) => r.remId);
      expect(ids).toEqual(['rem_1', 'rem_2', 'rem_3']);
      // First occurrence title preserved, not the duplicate's
      expect(result.results[0].title).toBe('First note');
    });

    it('should use default limit of 50', async () => {
      await adapter.search({ query: 'test' });

      expect(plugin.search.search).toHaveBeenCalledWith(
        expect.anything(),
        undefined,
        expect.objectContaining({ numResults: 1000 })
      );
    });

    it('should capture up to 1000 results for cursor-backed paging', async () => {
      await adapter.search({ query: 'test', limit: 7 });

      expect(plugin.search.search).toHaveBeenCalledWith(
        expect.anything(),
        undefined,
        expect.objectContaining({ numResults: 1000 })
      );
    });

    it('should trim results back to requested limit after dedupe and sorting', async () => {
      plugin.clearTestData();

      const r1 = plugin.addTestRem('r1', 'R1');
      const r2 = plugin.addTestRem('r2', 'R2');
      const r3 = plugin.addTestRem('r3', 'R3');
      const r4 = plugin.addTestRem('r4', 'R4');

      plugin.search.search.mockResolvedValueOnce([r1, r1, r2, r3, r4]);

      const result = await adapter.search({ query: 'r', limit: 3 });
      expect(result.results.map((r) => r.remId)).toEqual(['r1', 'r2', 'r3']);
    });

    it('should return a cursor and page through a stable search snapshot', async () => {
      plugin.clearTestData();

      const r1 = plugin.addTestRem('page_r1', 'Page R1');
      const r2 = plugin.addTestRem('page_r2', 'Page R2');
      const r3 = plugin.addTestRem('page_r3', 'Page R3');

      plugin.search.search.mockResolvedValueOnce([r1, r2, r3]);

      const firstPage = await adapter.search({ query: 'page', limit: 2 });
      expect(firstPage.results.map((r) => r.remId)).toEqual(['page_r1', 'page_r2']);
      expect(firstPage.hasMore).toBe(true);
      expect(firstPage.nextCursor).toBeDefined();
      expect(firstPage.truncated).toBe(false);

      plugin.search.search.mockClear();

      const secondPage = await adapter.search({
        query: 'page',
        limit: 2,
        cursor: firstPage.nextCursor,
      });

      expect(plugin.search.search).not.toHaveBeenCalled();
      expect(secondPage.results.map((r) => r.remId)).toEqual(['page_r3']);
      expect(secondPage.hasMore).toBe(false);
      expect(secondPage.nextCursor).toBeUndefined();
      expect(secondPage.truncated).toBe(false);
    });

    it('should reject a cursor used with a different query', async () => {
      plugin.clearTestData();
      const r1 = plugin.addTestRem('cursor_query_r1', 'Cursor Query R1');
      const r2 = plugin.addTestRem('cursor_query_r2', 'Cursor Query R2');
      plugin.search.search.mockResolvedValueOnce([r1, r2]);

      const firstPage = await adapter.search({ query: 'original', limit: 1 });

      await expect(
        adapter.search({ query: 'different', limit: 1, cursor: firstPage.nextCursor })
      ).rejects.toThrow('Search cursor does not match query');
    });

    it('should make snapshot-cap truncation explicit', async () => {
      plugin.clearTestData();
      const rems = Array.from({ length: 1000 }, (_, index) =>
        plugin.addTestRem(`cap_${index}`, `Cap ${index}`)
      );
      plugin.search.search.mockResolvedValueOnce(rems);

      const result = await adapter.search({ query: 'cap', limit: 5 });

      expect(result.results).toHaveLength(5);
      expect(result.hasMore).toBe(true);
      expect(result.nextCursor).toBeDefined();
      expect(result.truncated).toBe(true);
      expect(result.truncationReason).toBe('cursor_snapshot_limit');
    });

    it('should reject unsupported search contentMode mode', async () => {
      await expect(
        adapter.search({ query: 'note', contentMode: 'weird' as 'none' })
      ).rejects.toThrow('Invalid contentMode for search');
    });

    it('should sort results by remType priority', async () => {
      plugin.clearTestData();

      const textRem = plugin.addTestRem('t1', 'Plain text');
      const conceptRem = plugin.addTestRem('c1', 'A Concept');
      conceptRem.type = RemType.CONCEPT;
      const docRem = plugin.addTestRem('d1', 'A Document');
      docRem.setIsDocumentMock(true);
      const portalRem = plugin.addTestRem('p1', 'A Portal');
      portalRem.type = RemType.PORTAL;
      const descRem = plugin.addTestRem('desc1', 'A Descriptor');
      descRem.type = RemType.DESCRIPTOR;

      // SDK returns in arbitrary order: text, concept, document, portal, descriptor
      plugin.search.search.mockResolvedValueOnce([textRem, conceptRem, docRem, portalRem, descRem]);

      const result = await adapter.search({ query: 'test' });
      const types = result.results.map((r) => r.remType);

      // Should be sorted: document/concept (same priority, SDK order), portal, descriptor, text
      expect(types).toEqual(['concept', 'document', 'portal', 'descriptor', 'text']);
    });

    it('should preserve SDK order between document and concept at same priority', async () => {
      plugin.clearTestData();

      const docRem = plugin.addTestRem('d1', 'A Document');
      docRem.setIsDocumentMock(true);
      const conceptRem = plugin.addTestRem('c1', 'A Concept');
      conceptRem.type = RemType.CONCEPT;
      const textRem = plugin.addTestRem('t1', 'Text');

      // SDK order: document before concept within same top-priority group
      plugin.search.search.mockResolvedValueOnce([textRem, docRem, conceptRem]);

      const result = await adapter.search({ query: 'test' });
      const ids = result.results.map((r) => r.remId);

      expect(ids).toEqual(['d1', 'c1', 't1']);
    });

    it('should preserve intra-group order from SDK within each type', async () => {
      plugin.clearTestData();

      const doc1 = plugin.addTestRem('doc_a', 'Doc A');
      doc1.setIsDocumentMock(true);
      const textRem = plugin.addTestRem('t1', 'Text');
      const doc2 = plugin.addTestRem('doc_b', 'Doc B');
      doc2.setIsDocumentMock(true);

      // SDK order: doc_a (pos 0), t1 (pos 1), doc_b (pos 2)
      plugin.search.search.mockResolvedValueOnce([doc1, textRem, doc2]);

      const result = await adapter.search({ query: 'test' });
      const ids = result.results.map((r) => r.remId);

      // Documents grouped first (doc_a before doc_b preserving SDK order), then text
      expect(ids).toEqual(['doc_a', 'doc_b', 't1']);
    });

    it('should include aliases in search results when present', async () => {
      plugin.clearTestData();
      const rem = plugin.addTestRem('alias_search', 'Main Name');
      rem.setAliasesMock([['Alt Name 1'], ['Alt Name 2']]);

      plugin.search.search.mockResolvedValueOnce([rem]);

      const result = await adapter.search({ query: 'main' });
      expect(result.results[0].aliases).toEqual(['Alt Name 1', 'Alt Name 2']);
    });

    it('should include tags in search results when present', async () => {
      plugin.clearTestData();
      const workTag = plugin.addTestRem('tag_work', 'work');
      const urgentTag = plugin.addTestRem('tag_urgent', 'urgent');
      const rem = plugin.addTestRem('tagged_search', 'Tagged Search Note');
      rem.setTagRemsMock([workTag, urgentTag]);

      plugin.search.search.mockResolvedValueOnce([rem]);

      const result = await adapter.search({ query: 'Tagged' });
      expect(result.results[0].tags).toEqual([
        { tagRemId: 'tag_work', name: 'work' },
        { tagRemId: 'tag_urgent', name: 'urgent' },
      ]);
    });

    it('should include tags in search results when getTagRems returns tag rem objects', async () => {
      plugin.clearTestData();
      const workTag = plugin.addTestRem('tag_work_rems', 'work');
      const urgentTag = plugin.addTestRem('tag_urgent_rems', 'urgent');
      const rem = plugin.addTestRem('tagged_search_rems', 'Tagged Search Note');
      rem.setTagRemsMock([workTag, urgentTag]);

      plugin.search.search.mockResolvedValueOnce([rem]);

      const result = await adapter.search({ query: 'Tagged' });
      expect(result.results[0].tags).toEqual([
        { tagRemId: 'tag_work_rems', name: 'work' },
        { tagRemId: 'tag_urgent_rems', name: 'urgent' },
      ]);
    });

    it('should resolve tag names by Rem ID when getTagRems returns ID-only references', async () => {
      plugin.clearTestData();
      plugin.addTestRem('tag_id_only', 'id-only-tag');
      const rem = plugin.addTestRem('tagged_search_id_only', 'Tagged Search Note');
      rem.getTagRems = vi.fn(async () => [{ _id: 'tag_id_only' } as never]);

      plugin.search.search.mockResolvedValueOnce([rem]);

      const result = await adapter.search({ query: 'Tagged' });
      expect(result.results[0].tags).toEqual([{ tagRemId: 'tag_id_only', name: 'id-only-tag' }]);
    });

    it('should omit aliases when empty', async () => {
      const result = await adapter.search({ query: 'note' });
      expect(result.results[0].aliases).toBeUndefined();
    });

    it('should include tags on structured search child nodes when present', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_tags_struct_parent', 'Parent');
      const child = new MockRem('search_tags_struct_child', 'Tagged Child');
      const childTag = plugin.addTestRem('search_tags_child_tag', 'next-action');
      await child.setParent(parent);
      child.setTagRemsMock([childTag]);

      plugin.search.search.mockResolvedValueOnce([parent]);

      const result = await adapter.search({
        query: 'Parent',
        contentMode: 'structured',
      });

      expect(result.results[0].contentStructured).toEqual([
        {
          remId: 'search_tags_struct_child',
          title: 'Tagged Child',
          headline: 'Tagged Child',
          remType: 'text',
          tags: [{ tagRemId: 'search_tags_child_tag', name: 'next-action' }],
        },
      ]);
    });

    it('should pass depth and childLimit to markdown rendering', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_render', 'Parent');
      const child1 = new MockRem('sc1', 'Child 1');
      const child2 = new MockRem('sc2', 'Child 2');
      const child3 = new MockRem('sc3', 'Child 3');
      await child1.setParent(parent);
      await child2.setParent(parent);
      await child3.setParent(parent);

      plugin.search.search.mockResolvedValueOnce([parent]);

      const result = await adapter.search({
        query: 'test',
        contentMode: 'markdown',
        childLimit: 2,
      });

      const item = result.results[0];
      expect(item.content).toContain('Child 1');
      expect(item.content).toContain('Child 2');
      expect(item.content).not.toContain('Child 3');
      expect(item.contentProperties!.childrenRendered).toBe(2);
    });

    it('should filter powerup property nodes from structured and markdown content', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_filter_parent', 'Parent');
      const propertyNode = new MockRem('search_filter_property', 'Status');
      propertyNode.type = RemType.DESCRIPTOR;
      propertyNode.setPowerupPropertyMock(true);
      const userNode = new MockRem('search_filter_user', 'Visible child');
      await propertyNode.setParent(parent);
      await userNode.setParent(parent);

      plugin.search.search.mockResolvedValue([parent]);

      const structured = await adapter.search({
        query: 'Parent',
        contentMode: 'structured',
      });
      expect(structured.results[0].contentStructured).toEqual([
        {
          remId: 'search_filter_user',
          title: 'Visible child',
          headline: 'Visible child',
          remType: 'text',
        },
      ]);

      const markdown = await adapter.search({
        query: 'Parent',
        contentMode: 'markdown',
      });
      expect(markdown.results[0].content).toBe('- Visible child\n');
      expect(markdown.results[0].content).not.toContain('Status');
    });

    it('should trim trailing empty text leaf from markdown content', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('search_md_trim_parent', 'Parent');
      const child = new MockRem('search_md_trim_child', 'Visible child');
      const emptyTail = new MockRem('search_md_trim_empty', '');
      await child.setParent(parent);
      await emptyTail.setParent(parent);

      plugin.search.search.mockResolvedValueOnce([parent]);

      const result = await adapter.search({
        query: 'Parent',
        contentMode: 'markdown',
        depth: 1,
      });

      expect(result.results[0].content).toBe('- Visible child\n');
      expect(result.results[0].content).not.toContain('- \n');
    });

    it('should pass parentRemId to SDK search method', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('parent_rem_id', 'Parent Rem');
      const child = plugin.addTestRem('scoped_child', 'Scoped Note');
      await child.setParent(parent);
      plugin.search.search.mockResolvedValueOnce([child]);

      await adapter.search({
        query: 'Scoped',
        parentRemId: 'parent_rem_id',
      });

      expect(plugin.search.search).toHaveBeenCalledWith(
        expect.anything(),
        'parent_rem_id',
        expect.anything()
      );
    });

    it('should throw an error when descendant traversal exceeds max depth check of 100', async () => {
      plugin.clearTestData();
      const ancestor = plugin.addTestRem('ancestor', 'Ancestor');
      let current = ancestor;
      for (let i = 0; i < 101; i++) {
        const nextRem = plugin.addTestRem(`rem_${i}`, `Level ${i}`);
        await nextRem.setParent(current);
        current = nextRem;
      }
      plugin.search.search.mockResolvedValueOnce([current]);

      await expect(
        adapter.search({
          query: 'Level 100',
          parentRemId: 'ancestor',
        })
      ).rejects.toThrow('Subtree hierarchy validation exceeded maximum depth check of 100 levels');
    });

    it('should stop descendant traversal when a cyclic parent chain is encountered', async () => {
      plugin.clearTestData();
      const remA = plugin.addTestRem('cycle_a', 'Cycle A');
      const remB = plugin.addTestRem('cycle_b', 'Cycle B');
      await remA.setParent(remB);
      await remB.setParent(remA);
      plugin.search.search.mockResolvedValueOnce([remA]);

      const result = await adapter.search({
        query: 'Cycle',
        parentRemId: 'unrelated_parent',
      });

      expect(result.results).toEqual([]);
    });

    it('should correctly scope relationCache by ancestorId to prevent cross-ancestor cache collision', async () => {
      plugin.clearTestData();
      const parentX = plugin.addTestRem('parent_x', 'Parent X');
      const parentY = plugin.addTestRem('parent_y', 'Parent Y');
      const child = plugin.addTestRem('child', 'Child');
      await child.setParent(parentY);

      const cache = new Map<string, boolean>();

      // Check descendant of parentX (should be false)
      const isDescendantX = await adapter['isDescendant'](child as never, parentX._id, cache);
      expect(isDescendantX).toBe(false);

      // Check descendant of parentY (should be true)
      const isDescendantY = await adapter['isDescendant'](child as never, parentY._id, cache);
      expect(isDescendantY).toBe(true);
    });

    it('should validate cursor when parentRemId changes', async () => {
      plugin.clearTestData();
      const parent = plugin.addTestRem('parent_rem_id', 'Parent Rem');
      const child1 = plugin.addTestRem('scoped_child_cursor1', 'Scoped Note 1');
      const child2 = plugin.addTestRem('scoped_child_cursor2', 'Scoped Note 2');
      await child1.setParent(parent);
      await child2.setParent(parent);
      plugin.search.search.mockResolvedValueOnce([child1, child2]);

      const firstPage = await adapter.search({
        query: 'Scoped',
        parentRemId: 'parent_rem_id',
        limit: 1,
      });

      expect(firstPage.nextCursor).toBeDefined();

      // Rerun with same context should work and not call SDK search again
      plugin.search.search.mockClear();
      const sameContextPage = await adapter.search({
        query: 'Scoped',
        parentRemId: 'parent_rem_id',
        limit: 1,
        cursor: firstPage.nextCursor,
      });
      expect(plugin.search.search).not.toHaveBeenCalled();
      expect(sameContextPage.results).toHaveLength(1);
      expect(sameContextPage.results[0].remId).toBe('scoped_child_cursor2');

      // Rerun with different context should throw validation error
      await expect(
        adapter.search({
          query: 'Scoped',
          parentRemId: 'different_parent_rem_id',
          limit: 1,
          cursor: firstPage.nextCursor,
        })
      ).rejects.toThrow('Search cursor does not match query or parent rem id');
    });
  });

  describe('searchByTag', () => {
    it('should return nearest document ancestor for tagged rems', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_daily', 'daily', 'daily');
      const doc = plugin.addTestRem('doc_parent', 'Parent Document');
      doc.setIsDocumentMock(true);
      const child = plugin.addTestRem('tagged_child_doc', 'Tagged child');
      await child.setParent(doc);
      tag.setTaggedRemsMock([child]);

      const result = await adapter.searchByTag({ tagRemId: 'tag_daily' });
      expect(result.results).toHaveLength(1);
      expect(result.results[0].remId).toBe('doc_parent');
      expect(result.results[0].title).toBe('Parent Document');
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
    });

    it('should fallback to nearest non-document ancestor when no document exists', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_task', 'task', 'task');
      const parent = plugin.addTestRem('non_doc_parent', 'Grouping Parent');
      const child = plugin.addTestRem('tagged_child_non_doc', 'Tagged child');
      await child.setParent(parent);
      tag.setTaggedRemsMock([child]);

      const result = await adapter.searchByTag({ tagRemId: 'tag_task' });
      expect(result.results).toHaveLength(1);
      expect(result.results[0].remId).toBe('non_doc_parent');
      expect(result.results[0].title).toBe('Grouping Parent');
    });

    it('should deduplicate resolved ancestors', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_dedupe', 'dedupe', 'dedupe');
      const parent = plugin.addTestRem('dedupe_parent', 'Shared Parent');
      const childA = plugin.addTestRem('tagged_child_a', 'Tagged child A');
      const childB = plugin.addTestRem('tagged_child_b', 'Tagged child B');
      await childA.setParent(parent);
      await childB.setParent(parent);
      tag.setTaggedRemsMock([childA, childB]);

      const result = await adapter.searchByTag({ tagRemId: 'tag_dedupe' });
      expect(result.results).toHaveLength(1);
      expect(result.results[0].remId).toBe('dedupe_parent');
    });

    it('should expose all direct matches for deduplicated context results', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_matches', 'matches', 'matches');
      plugin.addTestRem('tagged_match_ref_target', 'Matched Reference');
      const parent = plugin.addTestRem('matches_parent', 'Shared Parent');
      const childA = plugin.addTestRem('tagged_match_a', 'Tagged child A');
      const childB = plugin.addTestRem('tagged_match_b', 'Tagged child B');
      childA.text = [
        'Tagged child A refs ',
        { i: 'q', _id: 'tagged_match_ref_target' },
      ] as unknown as string[];
      childA.setTagRemsMock([tag]);
      childB.setTagRemsMock([tag]);
      await childA.setParent(parent);
      await childB.setParent(parent);
      tag.setTaggedRemsMock([childA, childB]);

      const result = await adapter.searchByTag({ tagRemId: 'tag_matches' });
      expect(result.results).toHaveLength(1);
      expect(result.results[0].remId).toBe('matches_parent');
      expect(result.results[0].matchedRems).toEqual([
        {
          remId: 'tagged_match_a',
          title: 'Tagged child A refs [[Matched Reference]]',
          headline: 'Tagged child A refs [[Matched Reference]]',
          inlineRefs: [
            {
              text: 'Matched Reference',
              targetRemId: 'tagged_match_ref_target',
              kind: 'rem',
            },
          ],
          remType: 'text',
          parentRemId: 'matches_parent',
          parentTitle: 'Shared Parent',
          tags: [{ tagRemId: 'tag_matches', name: 'matches' }],
        },
        {
          remId: 'tagged_match_b',
          title: 'Tagged child B',
          headline: 'Tagged child B',
          remType: 'text',
          parentRemId: 'matches_parent',
          parentTitle: 'Shared Parent',
          tags: [{ tagRemId: 'tag_matches', name: 'matches' }],
        },
      ]);
    });

    it('should include requested ancestors on search-by-tag context results and matched rems', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_ancestors', 'ancestors', 'ancestors');
      const root = plugin.addTestRem('tag_ancestor_root', 'Root');
      const parent = plugin.addTestRem('tag_ancestor_parent', 'Parent');
      const child = plugin.addTestRem('tag_ancestor_child', 'Tagged child');
      await parent.setParent(root);
      await child.setParent(parent);
      child.setTagRemsMock([tag]);
      tag.setTaggedRemsMock([child]);

      const result = await adapter.searchByTag({
        tagRemId: 'tag_ancestors',
        ancestorDepth: 2,
      });

      expect(result.results[0].ancestors).toEqual([
        { remId: 'tag_ancestor_root', title: 'Root', remType: 'text' },
      ]);
      expect(result.results[0].matchedRems?.[0].ancestors).toEqual([
        { remId: 'tag_ancestor_parent', title: 'Parent', remType: 'text' },
        { remId: 'tag_ancestor_root', title: 'Root', remType: 'text' },
      ]);
    });

    it('should return directly tagged rems with context metadata in tagged mode', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_direct', 'direct', 'direct');
      const parent = plugin.addTestRem('direct_parent', 'Direct Parent');
      await parent.setType(RemType.CONCEPT);
      const child = plugin.addTestRem('direct_child', 'Direct child');
      child.setTagRemsMock([tag]);
      await child.setParent(parent);
      tag.setTaggedRemsMock([child]);

      const result = await adapter.searchByTag({
        tagRemId: 'tag_direct',
        resultMode: 'tagged',
      });
      expect(result.results).toHaveLength(1);
      expect(result.results[0]).toMatchObject({
        remId: 'direct_child',
        title: 'Direct child',
        parentRemId: 'direct_parent',
        parentTitle: 'Direct Parent',
        tags: [{ tagRemId: 'tag_direct', name: 'direct' }],
        contextRemId: 'direct_parent',
        contextTitle: 'Direct Parent',
        contextReason: 'ancestor-concept',
      });
      expect(result.results[0].matchedRems).toBeUndefined();
    });

    it('should page through stable tagged-mode snapshots', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_page_tagged', 'page tagged', 'page tagged');
      const noteA = plugin.addTestRem('tagged_page_a', 'Tagged Page A');
      const noteB = plugin.addTestRem('tagged_page_b', 'Tagged Page B');
      const noteC = plugin.addTestRem('tagged_page_c', 'Tagged Page C');
      tag.setTaggedRemsMock([noteA, noteB, noteC]);

      const firstPage = await adapter.searchByTag({
        tagRemId: 'tag_page_tagged',
        resultMode: 'tagged',
        limit: 2,
      });

      expect(firstPage.results.map((r) => r.remId)).toEqual(['tagged_page_a', 'tagged_page_b']);
      expect(firstPage.hasMore).toBe(true);
      expect(firstPage.nextCursor).toBeDefined();
      expect(firstPage.truncated).toBe(false);

      const noteD = plugin.addTestRem('tagged_page_d', 'Tagged Page D');
      tag.setTaggedRemsMock([noteD]);

      const secondPage = await adapter.searchByTag({
        tagRemId: 'tag_page_tagged',
        resultMode: 'tagged',
        limit: 2,
        cursor: firstPage.nextCursor,
      });

      expect(secondPage.results.map((r) => r.remId)).toEqual(['tagged_page_c']);
      expect(secondPage.hasMore).toBe(false);
      expect(secondPage.nextCursor).toBeUndefined();
      expect(secondPage.truncated).toBe(false);
    });

    it('should page context-mode snapshots with matched rem metadata intact', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_page_context', 'page context', 'page context');
      const parentA = plugin.addTestRem('context_page_parent_a', 'Context Page Parent A');
      const parentB = plugin.addTestRem('context_page_parent_b', 'Context Page Parent B');
      const childA1 = plugin.addTestRem('context_page_child_a1', 'Context Page Child A1');
      const childA2 = plugin.addTestRem('context_page_child_a2', 'Context Page Child A2');
      const childB = plugin.addTestRem('context_page_child_b', 'Context Page Child B');
      childA1.setTagRemsMock([tag]);
      childA2.setTagRemsMock([tag]);
      childB.setTagRemsMock([tag]);
      await childA1.setParent(parentA);
      await childA2.setParent(parentA);
      await childB.setParent(parentB);
      tag.setTaggedRemsMock([childA1, childA2, childB]);

      const firstPage = await adapter.searchByTag({ tagRemId: 'tag_page_context', limit: 1 });
      expect(firstPage.results).toHaveLength(1);
      expect(firstPage.results[0].remId).toBe('context_page_parent_a');
      expect(firstPage.results[0].matchedRems?.map((r) => r.remId)).toEqual([
        'context_page_child_a1',
        'context_page_child_a2',
      ]);
      expect(firstPage.hasMore).toBe(true);

      const secondPage = await adapter.searchByTag({
        tagRemId: 'tag_page_context',
        limit: 1,
        cursor: firstPage.nextCursor,
      });

      expect(secondPage.results).toHaveLength(1);
      expect(secondPage.results[0].remId).toBe('context_page_parent_b');
      expect(secondPage.results[0].matchedRems?.map((r) => r.remId)).toEqual([
        'context_page_child_b',
      ]);
      expect(secondPage.hasMore).toBe(false);
    });

    it('should reject search-by-tag cursors used with a different tag or mode', async () => {
      plugin.clearTestData();
      const tagA = plugin.addTestRem('tag_cursor_a', 'cursor a', 'cursor a');
      const tagB = plugin.addTestRem('tag_cursor_b', 'cursor b', 'cursor b');
      tagA.setTaggedRemsMock([
        plugin.addTestRem('tag_cursor_note_a', 'Cursor Note A'),
        plugin.addTestRem('tag_cursor_note_b', 'Cursor Note B'),
      ]);
      tagB.setTaggedRemsMock([plugin.addTestRem('tag_cursor_note_c', 'Cursor Note C')]);

      const firstPage = await adapter.searchByTag({
        tagRemId: 'tag_cursor_a',
        resultMode: 'tagged',
        limit: 1,
      });

      await expect(
        adapter.searchByTag({
          tagRemId: 'tag_cursor_b',
          resultMode: 'tagged',
          limit: 1,
          cursor: firstPage.nextCursor,
        })
      ).rejects.toThrow('Search by tag cursor does not match tagRemId/resultMode');

      await expect(
        adapter.searchByTag({
          tagRemId: 'tag_cursor_a',
          resultMode: 'context',
          limit: 1,
          cursor: firstPage.nextCursor,
        })
      ).rejects.toThrow('Search by tag cursor does not match tagRemId/resultMode');
    });

    it('should search by exact tag Rem ID without name or alias lookup', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_exact_id', 'Daily Renamed', 'old-name');
      tag.setAliasesMock([['daily'], ['#daily']]);
      const note = plugin.addTestRem('exact_id_target', 'Exact ID Target');
      tag.setTaggedRemsMock([note]);

      const result = await adapter.searchByTag({ tagRemId: 'tag_exact_id' });
      expect(result.results).toHaveLength(1);
      expect(result.results[0].remId).toBe('exact_id_target');
      expect(plugin.rem.findOne).toHaveBeenCalledWith('tag_exact_id');
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
    });

    it('should support search content rendering modes', async () => {
      plugin.clearTestData();
      const tag = plugin.addTestRem('tag_mode', 'mode', 'mode');
      const parent = plugin.addTestRem('mode_parent', 'Mode Parent');
      const child = plugin.addTestRem('mode_child', 'Mode Child');
      await child.setParent(parent);
      tag.setTaggedRemsMock([child]);

      const markdown = await adapter.searchByTag({
        tagRemId: 'tag_mode',
        contentMode: 'markdown',
      });
      expect(markdown.results[0].content).toBeDefined();
      expect(markdown.results[0].content).toContain('Mode Child');
      expect(markdown.results[0].contentProperties).toBeDefined();

      const structured = await adapter.searchByTag({
        tagRemId: 'tag_mode',
        contentMode: 'structured',
      });
      expect(structured.results[0].contentStructured).toEqual([
        {
          remId: 'mode_child',
          title: 'Mode Child',
          headline: 'Mode Child',
          remType: 'text',
        },
      ]);
      expect(structured.results[0].content).toBeUndefined();

      const none = await adapter.searchByTag({ tagRemId: 'tag_mode', contentMode: 'none' });
      expect(none.results[0].content).toBeUndefined();
      expect(none.results[0].contentStructured).toBeUndefined();
    });

    it('should include tags from the resolved target when present', async () => {
      plugin.clearTestData();
      const queryTag = plugin.addTestRem('tag_query', 'project', 'project');
      const targetTag = plugin.addTestRem('tag_target', 'work');
      const note = plugin.addTestRem('tag_target_note', 'Tagged target');
      note.setTagRemsMock([targetTag]);
      queryTag.setTaggedRemsMock([note]);

      const result = await adapter.searchByTag({ tagRemId: 'tag_query' });
      expect(result.results[0].tags).toEqual([{ tagRemId: 'tag_target', name: 'work' }]);
    });

    it('should return empty results when tag Rem ID is not found', async () => {
      plugin.clearTestData();
      const result = await adapter.searchByTag({ tagRemId: 'missing-tag-rem-id' });
      expect(result.results).toEqual([]);
    });

    it('should reject missing tag Rem ID', async () => {
      await expect(adapter.searchByTag({} as never)).rejects.toThrow('tagRemId must be a string');
    });
  });

  describe('readNote', () => {
    it('returns ordered root media metadata from text and backText when requested', async () => {
      const rem = plugin.addTestRem('media_order', '');
      rem.text = [
        'before',
        {
          i: 'i',
          imgId: 'front-image',
          url: '%LOCAL_FILE%front.png',
          title: 'Front',
          width: 640,
          height: 480,
        },
        { i: 'i', imgId: 'front-second', url: '%LOCAL_FILE%second.webp' },
      ] as unknown as string[];
      rem.backText = [
        { i: 'i', imgId: 'back-image', url: '%LOCAL_FILE%back.jpg' },
      ] as unknown as string[];

      const result = await adapter.readNote({
        remId: 'media_order',
        contentMode: 'none',
        includeMediaMetadata: true,
      });

      expect(result.media).toEqual([
        {
          mediaId: expect.stringMatching(/^media_[0-9a-f]{32}$/),
          kind: 'image',
          field: 'text',
          elementIndex: 1,
          imageIndex: 0,
          imgId: 'front-image',
          title: 'Front',
          dimensions: { width: 640, height: 480 },
          mimeType: 'image/png',
          source: 'remnote_managed_local',
        },
        {
          mediaId: expect.stringMatching(/^media_[0-9a-f]{32}$/),
          kind: 'image',
          field: 'text',
          elementIndex: 2,
          imageIndex: 1,
          imgId: 'front-second',
          mimeType: 'image/webp',
          source: 'remnote_managed_local',
        },
        {
          mediaId: expect.stringMatching(/^media_[0-9a-f]{32}$/),
          kind: 'image',
          field: 'backText',
          elementIndex: 0,
          imageIndex: 0,
          imgId: 'back-image',
          mimeType: 'image/jpeg',
          source: 'remnote_managed_local',
        },
      ]);
    });

    it('keeps media IDs stable after unrelated rich-text insertion', async () => {
      const rem = plugin.addTestRem('media_stable', '');
      const image = { i: 'i', imgId: 'stable-image', url: '%LOCAL_FILE%stable.png' };
      rem.text = [image] as unknown as string[];
      const first = await adapter.readNote({
        remId: rem._id,
        contentMode: 'none',
        includeMediaMetadata: true,
      });

      rem.text = ['unrelated', image] as unknown as string[];
      const second = await adapter.readNote({
        remId: rem._id,
        contentMode: 'none',
        includeMediaMetadata: true,
      });

      expect(second.media?.[0].mediaId).toBe(first.media?.[0].mediaId);
      expect(second.media?.[0].elementIndex).toBe(1);
    });

    it('omits media metadata by default', async () => {
      const rem = plugin.addTestRem('media_default_off', '');
      rem.text = [
        { i: 'i', imgId: 'hidden', url: '%LOCAL_FILE%hidden.png' },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: rem._id, contentMode: 'none' });

      expect(result.media).toBeUndefined();
    });

    it('recomputes a managed local locator and rejects stale media IDs', async () => {
      const rem = plugin.addTestRem('media_locator', '');
      rem.text = [
        { i: 'i', imgId: 'locator-image', url: '%LOCAL_FILE%opaque-image.png' },
      ] as unknown as string[];
      const read = await adapter.readNote({
        remId: rem._id,
        contentMode: 'none',
        includeMediaMetadata: true,
      });

      const locator = await adapter.getMediaLocator({
        remId: rem._id,
        field: 'text',
        mediaId: read.media![0].mediaId,
      });
      expect(locator.localToken).toBe('opaque-image.png');
      expect(locator.remId).toBe(rem._id);
      expect(locator.source).toBe('remnote_managed_local');
      expect(locator).not.toHaveProperty('path');

      rem.text = [];
      await expect(
        adapter.getMediaLocator({
          remId: rem._id,
          field: 'text',
          mediaId: read.media![0].mediaId,
        })
      ).rejects.toThrow('Stale or missing media ID');
    });

    it('rejects traversal in managed local media tokens', async () => {
      const rem = plugin.addTestRem('media_traversal', '');
      rem.text = [
        { i: 'i', imgId: 'bad-image', url: '%LOCAL_FILE%../secret.png' },
      ] as unknown as string[];
      const read = await adapter.readNote({
        remId: rem._id,
        contentMode: 'none',
        includeMediaMetadata: true,
      });

      await expect(
        adapter.getMediaLocator({
          remId: rem._id,
          field: 'text',
          mediaId: read.media![0].mediaId,
        })
      ).rejects.toThrow('Media path traversal rejected');
    });

    it.each([
      '../secret.png',
      '..\\secret.png',
      '%2Fsecret.png',
      '%5Csecret.png',
      '%00secret.png',
      '%E0%A4%A',
      '.',
      '..',
      '',
      'e\u0301.png',
      '%65%CC%81.png',
    ])('rejects unsafe managed local token %j', async (token) => {
      const remId = 'media_unsafe';
      const rem = plugin.addTestRem(remId, '');
      rem.text = [
        { i: 'i', imgId: `unsafe-${token}`, url: `%LOCAL_FILE%${token}` },
      ] as unknown as string[];
      const read = await adapter.readNote({
        remId,
        contentMode: 'none',
        includeMediaMetadata: true,
      });

      await expect(
        adapter.getMediaLocator({
          remId,
          field: 'text',
          mediaId: read.media![0].mediaId,
        })
      ).rejects.toThrow('Media path traversal rejected');
    });

    it('decodes safe percent-encoded managed local filenames', async () => {
      const rem = plugin.addTestRem('media_encoded_filename', '');
      rem.text = [
        { i: 'i', imgId: 'encoded-image', url: '%LOCAL_FILE%Screenshot%202026.png' },
      ] as unknown as string[];
      const read = await adapter.readNote({
        remId: rem._id,
        contentMode: 'none',
        includeMediaMetadata: true,
      });

      const locator = await adapter.getMediaLocator({
        remId: rem._id,
        field: 'text',
        mediaId: read.media![0].mediaId,
      });

      expect(locator.localToken).toBe('Screenshot 2026.png');
    });

    it('rejects external URLs when resolving a media locator', async () => {
      const rem = plugin.addTestRem('media_external', '');
      rem.text = [
        { i: 'i', imgId: 'external-image', url: 'https://example.test/image.png' },
      ] as unknown as string[];
      const read = await adapter.readNote({
        remId: rem._id,
        contentMode: 'none',
        includeMediaMetadata: true,
      });

      await expect(
        adapter.getMediaLocator({
          remId: rem._id,
          field: 'text',
          mediaId: read.media![0].mediaId,
        })
      ).rejects.toThrow('Unsupported media locator');
    });

    it('should read a note by ID with headline', async () => {
      plugin.addTestRem('read_test', 'Test content');

      const result = await adapter.readNote({
        remId: 'read_test',
      });

      expect(result.remId).toBe('read_test');
      expect(result.title).toBe('Test content');
      expect(result.headline).toBe('Test content');
    });

    it('should include parent context in read results when parent exists', async () => {
      const parent = plugin.addTestRem('read_parent_ctx', 'Parent title');
      const child = plugin.addTestRem('read_child_ctx', 'Child title');
      await child.setParent(parent);

      const result = await adapter.readNote({
        remId: 'read_child_ctx',
      });

      expect(result.parentRemId).toBe('read_parent_ctx');
      expect(result.parentTitle).toBe('Parent title');
    });

    it('should include parent-first ancestors in read results when requested', async () => {
      const root = plugin.addTestRem('read_ancestor_root', 'Root');
      const parent = plugin.addTestRem('read_ancestor_parent', 'Parent');
      const child = plugin.addTestRem('read_ancestor_child', 'Child');
      await parent.setParent(root);
      await child.setParent(parent);

      const result = await adapter.readNote({
        remId: 'read_ancestor_child',
        ancestorDepth: 1,
      });

      expect(result.ancestors).toEqual([
        { remId: 'read_ancestor_parent', title: 'Parent', remType: 'text' },
      ]);
      expect(result.ancestorsTruncated).toBe(true);
    });

    it('should omit verbose metadata in compact read view', async () => {
      const tag = plugin.addTestRem('read_compact_tag', 'tag');
      const rem = plugin.addTestRem('read_compact', 'Compact');
      rem.setTagRemsMock([tag]);

      const result = await adapter.readNote({
        remId: 'read_compact',
        contentMode: 'none',
        view: 'compact',
      });

      expect(result.tags).toBeUndefined();
      expect(result.aliases).toBeUndefined();
      expect(result.content).toBeUndefined();
      expect(result.contentProperties).toBeUndefined();
    });

    it('should omit parent context in read results for top-level rems', async () => {
      plugin.addTestRem('read_root_ctx', 'Root title');

      const result = await adapter.readNote({
        remId: 'read_root_ctx',
      });

      expect(result.parentRemId).toBeUndefined();
      expect(result.parentTitle).toBeUndefined();
    });

    it('should throw error for non-existent note', async () => {
      await expect(adapter.readNote({ remId: 'nonexistent' })).rejects.toThrow(
        'Note not found: nonexistent'
      );
    });

    it('should default contentMode to markdown for readNote', async () => {
      const parent = plugin.addTestRem('read_default', 'Parent');
      const child = new MockRem('read_child', 'Child text');
      await child.setParent(parent);

      const result = await adapter.readNote({ remId: 'read_default' });

      expect(result.content).toBeDefined();
      expect(result.content).toContain('Child text');
      expect(result.contentProperties).toBeDefined();
    });

    it('should return empty content for leaf note in markdown mode', async () => {
      plugin.addTestRem('no_children', 'Leaf note');

      const result = await adapter.readNote({
        remId: 'no_children',
      });

      expect(result.content).toBe('');
      expect(result.contentProperties).toEqual({
        childrenRendered: 0,
        childrenTotal: 0,
        contentTruncated: false,
      });
    });

    it('should omit content when contentMode is none', async () => {
      plugin.addTestRem('no_content', 'Note');

      const result = await adapter.readNote({
        remId: 'no_content',
        contentMode: 'none',
      });

      expect(result.content).toBeUndefined();
      expect(result.contentProperties).toBeUndefined();
    });

    it('should include structured child content when contentMode is structured', async () => {
      const parent = plugin.addTestRem('read_struct_parent', 'Parent');
      const child = new MockRem('read_struct_child', 'Child');
      const grandchild = new MockRem('read_struct_grandchild', 'Grandchild');
      await child.setParent(parent);
      await grandchild.setParent(child);

      const result = await adapter.readNote({
        remId: 'read_struct_parent',
        contentMode: 'structured',
        depth: 2,
      });

      expect(result.content).toBeUndefined();
      expect(result.contentProperties).toBeUndefined();
      expect(result.contentStructured).toEqual([
        {
          remId: 'read_struct_child',
          title: 'Child',
          headline: 'Child',
          remType: 'text',
          children: [
            {
              remId: 'read_struct_grandchild',
              title: 'Grandchild',
              headline: 'Grandchild',
              remType: 'text',
            },
          ],
        },
      ]);
    });

    it('should reject unsupported read_note contentMode mode', async () => {
      plugin.addTestRem('bad_mode_note', 'Note');

      await expect(
        adapter.readNote({ remId: 'bad_mode_note', contentMode: 'invalid-mode' as never })
      ).rejects.toThrow('Invalid contentMode for read_note');
    });

    it('should render children as indented markdown', async () => {
      const parent = plugin.addTestRem('md_test', 'Parent');
      plugin.addTestRem('md_ref_target', 'Markdown Target');
      const child = new MockRem('md_child', 'Child line');
      child.text = ['Child line ', { i: 'q', _id: 'md_ref_target' }] as unknown as string[];
      const grandchild = new MockRem('md_grandchild', 'Grandchild line');
      await child.setParent(parent);
      await grandchild.setParent(child);

      const result = await adapter.readNote({ remId: 'md_test' });

      expect(result.content).toBe('- Child line [[Markdown Target]]\n  - Grandchild line\n');
    });

    it('should respect depth parameter', async () => {
      const parent = plugin.addTestRem('depth_test', 'Parent');
      const child = new MockRem('child_depth', 'Child');
      const grandchild = new MockRem('grandchild_depth', 'Grandchild');

      await child.setParent(parent);
      await grandchild.setParent(child);

      const shallowResult = await adapter.readNote({
        remId: 'depth_test',
        depth: 1,
      });

      expect(shallowResult.content).toBe('- Child\n');
      expect(shallowResult.contentProperties!.childrenRendered).toBe(1);

      const deepResult = await adapter.readNote({
        remId: 'depth_test',
        depth: 2,
      });

      expect(deepResult.content).toBe('- Child\n  - Grandchild\n');
      expect(deepResult.contentProperties!.childrenRendered).toBe(2);
    });

    it('should respect childLimit', async () => {
      const parent = plugin.addTestRem('limit_test', 'Parent');
      for (let i = 0; i < 5; i++) {
        const child = new MockRem(`limit_child_${i}`, `Child ${i}`);
        await child.setParent(parent);
      }

      const result = await adapter.readNote({
        remId: 'limit_test',
        childLimit: 3,
      });

      expect(result.content).toContain('Child 0');
      expect(result.content).toContain('Child 1');
      expect(result.content).toContain('Child 2');
      expect(result.content).not.toContain('Child 3');
      expect(result.contentProperties!.childrenRendered).toBe(3);
    });

    it('should truncate content at maxContentLength', async () => {
      const parent = plugin.addTestRem('trunc_test', 'Parent');
      for (let i = 0; i < 10; i++) {
        const child = new MockRem(`trunc_child_${i}`, `Child number ${i} with some text`);
        await child.setParent(parent);
      }

      const result = await adapter.readNote({
        remId: 'trunc_test',
        maxContentLength: 80,
      });

      expect(result.content!.length).toBeLessThanOrEqual(80);
      expect(result.contentProperties!.contentTruncated).toBe(true);
      expect(result.contentProperties!.childrenRendered).toBeLessThan(10);
      // childrenTotal should reflect the actual count (not just rendered)
      expect(result.contentProperties!.childrenTotal).toBe(10);
    });

    it('should include aliases when present', async () => {
      const rem = plugin.addTestRem('alias_read', 'Primary Name');
      rem.setAliasesMock([['Alias One'], ['Alias Two']]);

      const result = await adapter.readNote({ remId: 'alias_read' });
      expect(result.aliases).toEqual(['Alias One', 'Alias Two']);
    });

    it('should include tags when present on read results', async () => {
      const workTag = plugin.addTestRem('read_tag_work', 'work');
      const urgentTag = plugin.addTestRem('read_tag_urgent', 'urgent');
      const rem = plugin.addTestRem('tagged_read', 'Tagged Read Note');
      rem.setTagRemsMock([workTag, urgentTag]);

      const result = await adapter.readNote({ remId: 'tagged_read', contentMode: 'none' });
      expect(result.tags).toEqual([
        { tagRemId: 'read_tag_work', name: 'work' },
        { tagRemId: 'read_tag_urgent', name: 'urgent' },
      ]);
    });

    it('should include tags on read results when getTagRems returns tag rem objects', async () => {
      const workTag = plugin.addTestRem('read_tag_work_rems', 'work');
      const urgentTag = plugin.addTestRem('read_tag_urgent_rems', 'urgent');
      const rem = plugin.addTestRem('tagged_read_rems', 'Tagged Read Note');
      rem.setTagRemsMock([workTag, urgentTag]);

      const result = await adapter.readNote({
        remId: 'tagged_read_rems',
        contentMode: 'none',
      });
      expect(result.tags).toEqual([
        { tagRemId: 'read_tag_work_rems', name: 'work' },
        { tagRemId: 'read_tag_urgent_rems', name: 'urgent' },
      ]);
    });

    it('should log a concise warning when getTagRems is missing on read results', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const rem = plugin.addTestRem('tagged_read_debug', 'Tagged Read Debug Note');
      rem.getTagRems = undefined as unknown as typeof rem.getTagRems;

      await adapter.readNote({ remId: 'tagged_read_debug', contentMode: 'none' });

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'Tag read unavailable for rem tagged_read_debug: getTagRems() is missing'
        )
      );

      warnSpy.mockRestore();
    });

    it('should omit aliases when none exist', async () => {
      plugin.addTestRem('no_alias', 'No Aliases');

      const result = await adapter.readNote({ remId: 'no_alias' });
      expect(result.aliases).toBeUndefined();
    });

    it('should include tags on structured read child nodes when present', async () => {
      const parent = plugin.addTestRem('read_tags_struct_parent', 'Parent');
      const child = new MockRem('read_tags_struct_child', 'Tagged Child');
      const childTag = plugin.addTestRem('read_tags_child_tag', 'reference');
      await child.setParent(parent);
      child.setTagRemsMock([childTag]);

      const result = await adapter.readNote({
        remId: 'read_tags_struct_parent',
        contentMode: 'structured',
        depth: 1,
      });

      expect(result.contentStructured).toEqual([
        {
          remId: 'read_tags_struct_child',
          title: 'Tagged Child',
          headline: 'Tagged Child',
          remType: 'text',
          tags: [{ tagRemId: 'read_tags_child_tag', name: 'reference' }],
        },
      ]);
    });

    it('should include type-aware delimiter in headline for concept with detail', async () => {
      const rem = plugin.addTestRem('concept_hl', 'Term');
      rem.type = RemType.CONCEPT;
      rem.backText = ['Definition'];
      rem.setPracticeDirectionMock('forward');

      const result = await adapter.readNote({ remId: 'concept_hl' });
      expect(result.headline).toBe('Term :: Definition');
    });

    it('should include type-aware delimiter in headline for descriptor with detail', async () => {
      const rem = plugin.addTestRem('desc_hl', 'Property');
      rem.type = RemType.DESCRIPTOR;
      rem.backText = ['Value'];
      rem.setPracticeDirectionMock('forward');

      const result = await adapter.readNote({ remId: 'desc_hl' });
      expect(result.headline).toBe('Property ;; Value');
    });

    it('should use >> delimiter for text type with detail', async () => {
      const rem = plugin.addTestRem('text_hl', 'Question');
      rem.backText = ['Answer'];
      rem.setPracticeDirectionMock('forward');

      const result = await adapter.readNote({ remId: 'text_hl' });
      expect(result.headline).toBe('Question >> Answer');
    });

    it('should render child headlines with type-aware delimiters in markdown', async () => {
      const parent = plugin.addTestRem('hl_parent', 'Parent');
      const child = new MockRem('hl_child', '');
      child.type = RemType.CONCEPT;
      child.text = ['Term', { i: 's' }, 'Definition'] as unknown as string[];
      await child.setParent(parent);

      const result = await adapter.readNote({ remId: 'hl_parent' });
      expect(result.content).toContain('Term :: Definition');
    });
  });

  describe('updateNote', () => {
    it('should reject all updates when write operations are disabled', async () => {
      plugin.addTestRem('blocked_update_test', 'Original title');
      adapter.updateSettings({ acceptWriteOperations: false });

      await expect(
        adapter.updateNote({
          remId: 'blocked_update_test',
          title: 'New title',
        })
      ).rejects.toThrow('Write operations are disabled in Automation Bridge settings');
    });

    it('should update note title', async () => {
      plugin.addTestRem('update_test', 'Original title');

      const result = await adapter.updateNote({
        remId: 'update_test',
        title: 'New title',
      });

      expect(result.remIds).toContain('update_test');

      const updatedRem = await plugin.rem.findOne('update_test');
      expect(updatedRem!.text).toEqual(['New title']);
    });

    it('should update note title with markdown and parse it', async () => {
      plugin.addTestRem('update_1', 'Original title');
      vi.spyOn(plugin.richText, 'parseFromMarkdown').mockImplementation(async (s: string) => [s]);

      await adapter.updateNote({
        remId: 'update_1',
        title: 'New [Link](url)',
      });

      expect(plugin.richText.parseFromMarkdown).toHaveBeenCalledWith('New [Link](url)');
      const rem = await plugin.rem.findOne('update_1');
      expect(rem!.text).toEqual(['New [Link](url)']);
    });

    it('should update note title with exact Rem references from id tokens', async () => {
      plugin.addTestRem('update_ref_note', 'Original title');
      plugin.addTestRem('update_ref_target', 'Target');

      await adapter.updateNote({
        remId: 'update_ref_note',
        title: 'New [[id:update_ref_target]]',
      });

      const rem = await plugin.rem.findOne('update_ref_note');
      expect(rem!.text).toEqual(['New ', { i: 'q', _id: 'update_ref_target' }]);
    });

    it('should add and remove normalized aliases idempotently without changing other note state', async () => {
      const parent = plugin.addTestRem('alias_parent', 'Parent');
      const rem = plugin.addTestRem('alias_update', 'Primary Title');
      rem.backText = ['Card detail'];
      rem.type = RemType.CONCEPT;
      rem.setAliasesMock([['Existing   Alias'], ['Remove Me'], [' Remove   Me ']]);
      await rem.setParent(parent);
      await rem.addTag('tag-rem-id');

      const result = await adapter.updateNote({
        remId: 'alias_update',
        addAliases: [' Existing Alias ', 'İstanbul', '日本語', 'Primary   Title'],
        removeAliases: [' Remove   Me ', 'Missing Alias'],
      });

      expect(result).toEqual({ titles: ['Primary Title'], remIds: ['alias_update'] });
      const readResult = await adapter.readNote({ remId: 'alias_update', view: 'full' });
      expect(readResult.aliases).toEqual(['Existing   Alias', 'İstanbul', '日本語']);
      expect(rem.text).toEqual(['Primary Title']);
      expect(rem.backText).toEqual(['Card detail']);
      expect(rem.type).toBe(RemType.CONCEPT);
      expect(await rem.getParentRem()).toBe(parent);
      expect(rem.getTags()).toEqual(['tag-rem-id']);

      await adapter.updateNote({ remId: 'alias_update', addAliases: ['İstanbul', '日本語'] });
      expect((await rem.getAliases()).map((alias) => alias.text)).toEqual([
        ['Existing   Alias'],
        ['İstanbul'],
        ['日本語'],
      ]);
    });

    it('should apply title and alias changes in one transaction', async () => {
      const rem = plugin.addTestRem('alias_and_title', 'Old Title');
      rem.setAliasesMock([['Existing Alias']]);
      const transactionCallsBefore = plugin.app.transaction.mock.calls.length;

      const result = await adapter.updateNote({
        remId: 'alias_and_title',
        title: 'New Title',
        addAliases: ['New Title', 'Added Alias'],
        removeAliases: ['Existing Alias'],
      });

      expect(plugin.app.transaction.mock.calls.length).toBe(transactionCallsBefore + 1);
      expect(result).toEqual({ titles: ['New Title'], remIds: ['alias_and_title'] });
      expect(rem.text).toEqual(['New Title']);
      expect((await rem.getAliases()).map((alias) => alias.text)).toEqual([['Added Alias']]);
    });

    it('should fail loudly when RemNote does not unlink a removed alias', async () => {
      const rem = plugin.addTestRem('alias_remove_unlink_failure', 'Primary Title');
      rem.setAliasesMock([['Stuck Alias']]);
      const [aliasRem] = await rem.getAliases();
      vi.spyOn(aliasRem, 'remove').mockResolvedValue(undefined);

      await expect(
        adapter.updateNote({
          remId: 'alias_remove_unlink_failure',
          removeAliases: ['Stuck Alias'],
        })
      ).rejects.toThrow('Failed to remove alias(es): Stuck Alias');
    });

    it('should apply highlight to text and backText without changing content', async () => {
      const rem = plugin.addTestRem('alias_highlight_apply', 'Plain Title');
      rem.backText = ['Back detail'];

      await adapter.updateNote({ remId: 'alias_highlight_apply', highlight: 3 });

      expect(rem.text).toEqual([{ i: 'm', text: 'Plain Title', h: 3 }]);
      expect(rem.backText).toEqual([{ i: 'm', text: 'Back detail', h: 3 }]);
    });

    it('should reject non-numeric highlight values before writing', async () => {
      const rem = plugin.addTestRem('highlight_invalid_test', 'Plain Title');

      await expect(
        adapter.updateNote({ remId: 'highlight_invalid_test', highlight: 'Yellow' })
      ).rejects.toThrow('color names are not supported');
      await expect(
        adapter.updateNote({ remId: 'highlight_invalid_test', highlight: 3.5 })
      ).rejects.toThrow('numeric palette ID');
      await expect(
        adapter.updateNote({ remId: 'highlight_invalid_test', highlight: -1 })
      ).rejects.toThrow('numeric palette ID');
      expect(rem.text).toEqual(['Plain Title']);

      // Numeric strings are accepted and stored as numbers.
      await adapter.updateNote({ remId: 'highlight_invalid_test', highlight: '3' });
      expect(rem.text).toEqual([{ i: 'm', text: 'Plain Title', h: 3 }]);
    });

    it('should remove highlight when highlight is null', async () => {
      const rem = plugin.addTestRem('alias_highlight_clear', 'Plain Title');
      rem.text = [{ i: 'm', text: 'Plain Title', h: 3 }];
      rem.backText = [{ i: 'm', text: 'Back detail', h: 3 }];

      await adapter.updateNote({ remId: 'alias_highlight_clear', highlight: null });

      expect(rem.text).toEqual([{ i: 'm', text: 'Plain Title' }]);
      expect(rem.backText).toEqual([{ i: 'm', text: 'Back detail' }]);
    });

    it('should reject overlapping normalized alias additions and removals', async () => {
      plugin.addTestRem('alias_overlap', 'Primary Title');

      await expect(
        adapter.updateNote({
          remId: 'alias_overlap',
          addAliases: ['Same   Alias'],
          removeAliases: [' Same Alias '],
        })
      ).rejects.toThrow('Alias cannot be both added and removed: Same Alias');
    });

    it('should reject invalid update alias payloads', async () => {
      plugin.addTestRem('invalid_alias_update', 'Primary Title');

      await expect(
        adapter.updateNote({
          remId: 'invalid_alias_update',
          addAliases: [''],
        })
      ).rejects.toThrow('addAliases must not contain empty aliases');

      await expect(
        adapter.updateNote({
          remId: 'invalid_alias_update',
          removeAliases: [42],
        } as unknown as Parameters<typeof adapter.updateNote>[0])
      ).rejects.toThrow('removeAliases must be an array of strings');
    });

    it('should set, replace, and clear card hints directly on classic and inline cards', async () => {
      const classic = plugin.addTestRem('hint_direct_classic', 'Question');
      classic.backText = ['Answer'];

      const setResult = await adapter.updateNote({
        remId: 'hint_direct_classic',
        frontCardHint: 'Front clue',
        backCardHint: 'Back clue',
      });
      expect(setResult).toEqual({
        titles: ['Question'],
        remIds: ['hint_direct_classic'],
        frontCardHint: 'Front clue',
        backCardHint: 'Back clue',
      });
      expect(classic.text).toEqual([
        'Question',
        { i: 'm', text: 'Back clue', 'card-hint-front': true },
      ]);
      expect(classic.backText).toEqual([
        { i: 'm', text: 'Front clue', 'card-hint-back': true },
        'Answer',
      ]);
      const classicFull = await adapter.readNote({
        remId: 'hint_direct_classic',
        view: 'full',
        contentMode: 'none',
      });
      expect(classicFull).toMatchObject({
        title: 'Question',
        headline: 'Question >> Answer',
        frontCardHint: 'Front clue',
        backCardHint: 'Back clue',
      });

      const replaced = await adapter.updateNote({
        remId: 'hint_direct_classic',
        frontCardHint: 'New clue',
      });
      expect(replaced).toMatchObject({
        frontCardHint: 'New clue',
        backCardHint: 'Back clue',
      });
      expect(classic.backText).toEqual([
        { i: 'm', text: 'New clue', 'card-hint-back': true },
        'Answer',
      ]);

      const cleared = await adapter.updateNote({
        remId: 'hint_direct_classic',
        frontCardHint: null,
        backCardHint: '',
      });
      expect(cleared).toMatchObject({ frontCardHint: null, backCardHint: null });
      expect(classic.text).toEqual(['Question']);
      expect(classic.backText).toEqual(['Answer']);

      const inline = plugin.addTestRem('hint_direct_inline', '');
      inline.text = ['Question', { i: 's' }, 'Answer'];
      const inlineResult = await adapter.updateNote({
        remId: 'hint_direct_inline',
        frontCardHint: 'Inline clue',
      });
      expect(inlineResult.frontCardHint).toBe('Inline clue');
      expect(inline.text).toEqual([
        'Question',
        { i: 's' },
        { i: 'm', text: 'Inline clue', 'card-hint-back': true },
        'Answer',
      ]);
      const inlineClear = await adapter.updateNote({
        remId: 'hint_direct_inline',
        frontCardHint: null,
      });
      expect(inlineClear.frontCardHint).toBeNull();
      expect(inline.text).toEqual(['Question', { i: 's' }, 'Answer']);
    });

    it('should combine hint edits with rich text and highlight updates, and reject invalid hint types', async () => {
      const rem = plugin.addTestRem('hint_direct_combined', 'Old question');
      rem.backText = ['Old answer'];

      const result = await adapter.updateNote({
        remId: 'hint_direct_combined',
        title: 'New question',
        frontCardHint: 'Look closely',
        highlight: 3,
      });

      expect(result).toMatchObject({
        titles: ['New question'],
        frontCardHint: 'Look closely',
        backCardHint: null,
      });
      expect(rem.text).toEqual([{ i: 'm', text: 'New question', h: 3 }]);
      expect(rem.backText).toEqual([
        { i: 'm', text: 'Look closely', 'card-hint-back': true, h: 3 },
        { i: 'm', text: 'Old answer', h: 3 },
      ]);

      await expect(
        adapter.updateNote({
          remId: 'hint_direct_combined',
          frontCardHint: 42,
        } as unknown as Parameters<typeof adapter.updateNote>[0])
      ).rejects.toThrow('frontCardHint must be a string or null');
    });

    it('should preserve existing frontCardHint and backCardHint when replacing richText, title, or richTextBack without hint fields', async () => {
      // MC / /hint card: card-hint-back lives directly on rem.text
      const mcRem = plugin.addTestRem('mc_preserve_hint', '');
      mcRem.text = [
        { i: 'm', text: 'Keep this clue', 'card-hint-back': true },
        'Old MC question',
      ] as unknown as string[];
      await adapter.updateNote({
        remId: 'mc_preserve_hint',
        richText: [{ type: 'text', value: 'Line 1\nLine 2' }],
      });
      expect(mcRem.text).toEqual([
        { i: 'm', text: 'Keep this clue', 'card-hint-back': true },
        'Line 1\nLine 2',
      ]);

      // Classic card: card-hint-back lives on backText, card-hint-front on text
      const classicRem = plugin.addTestRem('classic_preserve_hint', '');
      classicRem.text = [
        'Old Q',
        { i: 'm', text: 'Back clue', 'card-hint-front': true },
      ] as unknown as string[];
      classicRem.backText = [
        { i: 'm', text: 'Front clue', 'card-hint-back': true },
        'Old A',
      ] as unknown as string[];
      await adapter.updateNote({
        remId: 'classic_preserve_hint',
        richText: [{ type: 'text', value: 'New Q' }],
        richTextBack: [{ type: 'text', value: 'New A' }],
      });
      expect(classicRem.text).toEqual([
        'New Q',
        { i: 'm', text: 'Back clue', 'card-hint-front': true },
      ]);
      expect(classicRem.backText).toEqual([
        { i: 'm', text: 'Front clue', 'card-hint-back': true },
        'New A',
      ]);

      // Explicit null still clears the preserved hint
      await adapter.updateNote({
        remId: 'mc_preserve_hint',
        frontCardHint: null,
      });
      expect(mcRem.text).toEqual(['Line 1\nLine 2']);
    });

    it('should throw error for non-existent note', async () => {
      await expect(
        adapter.updateNote({
          remId: 'nonexistent',
          title: 'New title',
        })
      ).rejects.toThrow('Note not found: nonexistent');
    });

    it('should reject update without any requested operation', async () => {
      plugin.addTestRem('update_missing_title_test', 'Original title');

      await expect(
        adapter.updateNote({
          remId: 'update_missing_title_test',
        } as Parameters<typeof adapter.updateNote>[0])
      ).rejects.toThrow('update_note requires title, addAliases, removeAliases, or highlight');
    });
  });

  describe('setDocumentStatus', () => {
    it('should preview marking a concept Rem as a document without changing it', async () => {
      const rem = plugin.addTestRem('doc_status_preview', 'Preview concept');
      rem.type = RemType.CONCEPT;
      rem.backText = ['Preview detail'];
      rem.setPracticeDirectionMock('forward');

      const result = await adapter.setDocumentStatus({
        remId: 'doc_status_preview',
        isDocument: true,
      });

      expect(result).toMatchObject({
        remId: 'doc_status_preview',
        title: 'Preview concept',
        oldRemType: 'concept',
        newRemType: 'document',
        oldIsDocument: false,
        newIsDocument: true,
        requestedIsDocument: true,
        dryRun: true,
        changed: false,
        wouldChange: true,
        sdkSupportsDocumentStatus: true,
        cardDirectionBefore: 'forward',
      });
      expect(result.warnings?.[0]).toContain('concept/card status');
      expect(await rem.isDocument()).toBe(false);
    });

    it('should mark a concept Rem as a document and preserve card metadata', async () => {
      const rem = plugin.addTestRem('doc_status_apply', 'Apply concept');
      rem.type = RemType.CONCEPT;
      rem.backText = ['Apply detail'];
      rem.setPracticeDirectionMock('forward');

      const result = await adapter.setDocumentStatus({
        remId: 'doc_status_apply',
        isDocument: true,
        dryRun: false,
        expectedOldRemType: 'concept',
      });

      expect(result).toMatchObject({
        remId: 'doc_status_apply',
        oldRemType: 'concept',
        newRemType: 'document',
        oldIsDocument: false,
        newIsDocument: true,
        dryRun: false,
        changed: true,
        wouldChange: true,
        cardDirectionBefore: 'forward',
        cardDirectionAfter: 'forward',
      });
      expect(rem.type).toBe(RemType.CONCEPT);
      expect(rem.backText).toEqual(['Apply detail']);
      expect(await rem.isDocument()).toBe(true);

      const readResult = await adapter.readNote({ remId: 'doc_status_apply' });
      expect(readResult.remType).toBe('document');
      expect(readResult.cardDirection).toBe('forward');
    });

    it('should unmark a document concept and reveal its concept classification', async () => {
      const rem = plugin.addTestRem('doc_status_unset', 'Unset concept');
      rem.type = RemType.CONCEPT;
      rem.setIsDocumentMock(true);

      const result = await adapter.setDocumentStatus({
        remId: 'doc_status_unset',
        isDocument: false,
        dryRun: false,
        expectedOldRemType: 'document',
      });

      expect(result.oldRemType).toBe('document');
      expect(result.newRemType).toBe('concept');
      expect(result.changed).toBe(true);
      expect(await rem.isDocument()).toBe(false);
      expect(rem.type).toBe(RemType.CONCEPT);
    });

    it('should not mutate when production request already matches document status', async () => {
      const rem = plugin.addTestRem('doc_status_noop', 'Already document');
      rem.setIsDocumentMock(true);
      const setIsDocumentSpy = vi.spyOn(rem, 'setIsDocument');

      const result = await adapter.setDocumentStatus({
        remId: 'doc_status_noop',
        isDocument: true,
        dryRun: false,
        expectedOldRemType: 'document',
      });

      expect(result).toMatchObject({
        oldRemType: 'document',
        newRemType: 'document',
        oldIsDocument: true,
        newIsDocument: true,
        dryRun: false,
        changed: false,
        wouldChange: false,
      });
      expect(setIsDocumentSpy).not.toHaveBeenCalled();
    });

    it('should reject stale expectedOldRemType', async () => {
      const rem = plugin.addTestRem('doc_status_stale', 'Stale concept');
      rem.type = RemType.CONCEPT;

      await expect(
        adapter.setDocumentStatus({
          remId: 'doc_status_stale',
          isDocument: true,
          dryRun: false,
          expectedOldRemType: 'document',
        })
      ).rejects.toThrow('Expected old remType document, but current remType is concept');
    });

    it('should reject document status updates when write operations are disabled', async () => {
      plugin.addTestRem('doc_status_blocked', 'Blocked');
      adapter.updateSettings({ acceptWriteOperations: false });

      await expect(
        adapter.setDocumentStatus({
          remId: 'doc_status_blocked',
          isDocument: true,
        })
      ).rejects.toThrow('Write operations are disabled in Automation Bridge settings');
    });
  });

  describe('listChildren', () => {
    it('should list direct children only with paging', async () => {
      const parent = plugin.addTestRem('list_parent', 'Parent');
      const childA = plugin.addTestRem('list_child_a', 'Child A');
      const childB = plugin.addTestRem('list_child_b', 'Child B');
      const grandchild = plugin.addTestRem('list_grandchild', 'Grandchild');
      await childA.setParent(parent);
      await childB.setParent(parent);
      await grandchild.setParent(childA);

      const firstPage = await adapter.listChildren({ parentRemId: 'list_parent', limit: 1 });

      expect(firstPage.children).toHaveLength(1);
      expect(firstPage.children[0].remId).toBe('list_child_a');
      expect(firstPage.children[0].contentStructured).toBeUndefined();
      expect(firstPage.hasMore).toBe(true);
      expect(firstPage.nextCursor).toBeDefined();
      expect(firstPage.totalChildren).toBe(2);

      const secondPage = await adapter.listChildren({
        parentRemId: 'list_parent',
        limit: 1,
        cursor: firstPage.nextCursor,
      });

      expect(secondPage.children).toHaveLength(1);
      expect(secondPage.children[0].remId).toBe('list_child_b');
      expect(secondPage.hasMore).toBe(false);
    });

    it('should include child ancestors when requested', async () => {
      const root = plugin.addTestRem('list_root', 'Root');
      const parent = plugin.addTestRem('list_parent_anc', 'Parent');
      const child = plugin.addTestRem('list_child_anc', 'Child');
      await parent.setParent(root);
      await child.setParent(parent);

      const result = await adapter.listChildren({
        parentRemId: 'list_parent_anc',
        ancestorDepth: 2,
      });

      expect(result.children[0].ancestors).toEqual([
        { remId: 'list_parent_anc', title: 'Parent', remType: 'text' },
        { remId: 'list_root', title: 'Root', remType: 'text' },
      ]);
    });
  });

  describe('moveNote', () => {
    it('should dry-run a move without changing parent', async () => {
      const oldParent = plugin.addTestRem('move_old_parent', 'Old Parent');
      plugin.addTestRem('move_new_parent', 'New Parent');
      const child = plugin.addTestRem('move_child', 'Move Child');
      await child.setParent(oldParent);

      const result = await adapter.moveNote({
        remId: 'move_child',
        newParentRemId: 'move_new_parent',
        ancestorDepth: 1,
      });

      expect(result.dryRun).toBe(true);
      expect(result.oldParentRemId).toBe('move_old_parent');
      expect(result.newParentRemId).toBe('move_new_parent');
      expect((await child.getParentRem())?._id).toBe('move_old_parent');
    });

    it('should mark dry-run ancestors after as truncated when new parent has hidden ancestors', async () => {
      const oldParent = plugin.addTestRem('move_truncated_old_parent', 'Old Parent');
      const root = plugin.addTestRem('move_truncated_root', 'Root');
      const newParent = plugin.addTestRem('move_truncated_new_parent', 'New Parent');
      const child = plugin.addTestRem('move_truncated_child', 'Move Child');
      await newParent.setParent(root);
      await child.setParent(oldParent);

      const result = await adapter.moveNote({
        remId: 'move_truncated_child',
        newParentRemId: 'move_truncated_new_parent',
        ancestorDepth: 1,
      });

      expect(result.ancestorsAfter).toEqual([
        { remId: 'move_truncated_new_parent', title: 'New Parent', remType: 'text' },
      ]);
      expect(result.ancestorsAfterTruncated).toBe(true);
      expect((await child.getParentRem())?._id).toBe('move_truncated_old_parent');
    });

    it('should move a note and preserve its children', async () => {
      const oldParent = plugin.addTestRem('move_apply_old_parent', 'Old Parent');
      plugin.addTestRem('move_apply_new_parent', 'New Parent');
      const child = plugin.addTestRem('move_apply_child', 'Move Child');
      const grandchild = plugin.addTestRem('move_apply_grandchild', 'Grandchild');
      await child.setParent(oldParent);
      await grandchild.setParent(child);

      const result = await adapter.moveNote({
        remId: 'move_apply_child',
        newParentRemId: 'move_apply_new_parent',
        dryRun: false,
        expectedOldParentRemId: 'move_apply_old_parent',
      });

      expect(result.dryRun).toBe(false);
      expect((await child.getParentRem())?._id).toBe('move_apply_new_parent');
      expect((await grandchild.getParentRem())?._id).toBe('move_apply_child');
    });

    it('should reject stale expected parent and descendant moves', async () => {
      const oldParent = plugin.addTestRem('move_guard_old_parent', 'Old Parent');
      const child = plugin.addTestRem('move_guard_child', 'Move Child');
      const grandchild = plugin.addTestRem('move_guard_grandchild', 'Grandchild');
      await child.setParent(oldParent);
      await grandchild.setParent(child);

      await expect(
        adapter.moveNote({
          remId: 'move_guard_child',
          newParentRemId: 'move_guard_old_parent',
          expectedOldParentRemId: 'different_parent',
          dryRun: false,
        })
      ).rejects.toThrow('Current parent does not match expectedOldParentRemId');

      await expect(
        adapter.moveNote({
          remId: 'move_guard_child',
          newParentRemId: 'move_guard_grandchild',
          dryRun: false,
        })
      ).rejects.toThrow('Cannot move a note under one of its descendants');
    });

    it('should place a downward same-parent move at the requested final position', async () => {
      const parent = plugin.addTestRem('move_gap_parent', 'Parent');
      const a = plugin.addTestRem('move_gap_a', 'A');
      const b = plugin.addTestRem('move_gap_b', 'B');
      const c = plugin.addTestRem('move_gap_c', 'C');
      const d = plugin.addTestRem('move_gap_d', 'D');
      await a.setParent(parent);
      await b.setParent(parent);
      await c.setParent(parent);
      await d.setParent(parent);

      // Move A after C within the same parent: final order must be B, C, A, D.
      // The mock setParent models the real SDK gap-before-removal semantics,
      // so this fails if getMovePosition does not skip the moving Rem's slot.
      await adapter.moveNote({
        remId: 'move_gap_a',
        newParentRemId: 'move_gap_parent',
        position: 'after',
        siblingRemId: 'move_gap_c',
        dryRun: false,
      });

      expect((await parent.getChildrenRem()).map((child) => child._id)).toEqual([
        'move_gap_b',
        'move_gap_c',
        'move_gap_a',
        'move_gap_d',
      ]);
    });

    it('should place a same-parent move to last at the end', async () => {
      const parent = plugin.addTestRem('move_last_parent', 'Parent');
      const a = plugin.addTestRem('move_last_a', 'A');
      const b = plugin.addTestRem('move_last_b', 'B');
      const c = plugin.addTestRem('move_last_c', 'C');
      await a.setParent(parent);
      await b.setParent(parent);
      await c.setParent(parent);

      await adapter.moveNote({
        remId: 'move_last_a',
        newParentRemId: 'move_last_parent',
        position: 'last',
        dryRun: false,
      });

      expect((await parent.getChildrenRem()).map((child) => child._id)).toEqual([
        'move_last_b',
        'move_last_c',
        'move_last_a',
      ]);
    });

    it('should place an upward same-parent move at the requested final position', async () => {
      const parent = plugin.addTestRem('move_up_parent', 'Parent');
      const a = plugin.addTestRem('move_up_a', 'A');
      const b = plugin.addTestRem('move_up_b', 'B');
      const c = plugin.addTestRem('move_up_c', 'C');
      await a.setParent(parent);
      await b.setParent(parent);
      await c.setParent(parent);

      await adapter.moveNote({
        remId: 'move_up_c',
        newParentRemId: 'move_up_parent',
        position: 'before',
        siblingRemId: 'move_up_a',
        dryRun: false,
      });

      expect((await parent.getChildrenRem()).map((child) => child._id)).toEqual([
        'move_up_c',
        'move_up_a',
        'move_up_b',
      ]);
    });
  });

  describe('deleteNote', () => {
    async function setupTree() {
      const parent = plugin.addTestRem('delete_parent', 'Parent');
      const target = plugin.addTestRem('delete_target', 'Delete Target');
      const child1 = plugin.addTestRem('delete_child_1', 'Child 1');
      const child2 = plugin.addTestRem('delete_child_2', 'Child 2');
      const grandchild = plugin.addTestRem('delete_grandchild', 'Grandchild');
      await target.setParent(parent);
      await child1.setParent(target);
      await child2.setParent(target);
      await grandchild.setParent(child1);
      adapter.updateSettings({ acceptDeleteOperation: true });
      return { parent, target, child1, child2, grandchild };
    }

    it('should reject when the delete setting is off (default)', async () => {
      plugin.addTestRem('delete_off_target', 'Target');

      await expect(adapter.deleteNote({ remId: 'delete_off_target' })).rejects.toThrow(
        'Delete operation is disabled in Automation Bridge settings'
      );
    });

    it('should dry-run by default and report descendant counts without deleting', async () => {
      const { target } = await setupTree();

      const result = await adapter.deleteNote({ remId: 'delete_target' });

      expect(result).toMatchObject({
        remId: 'delete_target',
        title: 'Delete Target',
        dryRun: true,
        deleted: false,
        parentRemId: 'delete_parent',
        childCount: 2,
        descendantCount: 3,
      });
      expect(await plugin.rem.findOne('delete_target')).toBeTruthy();
      expect(target._id).toBe('delete_target');
    });

    it('should require expectedDescendantCount for a real delete with descendants', async () => {
      await setupTree();

      await expect(adapter.deleteNote({ remId: 'delete_target', dryRun: false })).rejects.toThrow(
        'Run with dryRun first and pass expectedDescendantCount to confirm.'
      );

      await expect(
        adapter.deleteNote({
          remId: 'delete_target',
          dryRun: false,
          expectedDescendantCount: 2,
        })
      ).rejects.toThrow(
        'Descendant count does not match expectedDescendantCount: expected 2, got 3'
      );
    });

    it('should reject a stale expectedTitle', async () => {
      await setupTree();

      await expect(
        adapter.deleteNote({ remId: 'delete_target', expectedTitle: 'Something Else' })
      ).rejects.toThrow('Current title does not match expectedTitle');
    });

    it('should delete the subtree when counts confirm', async () => {
      const { parent, target } = await setupTree();

      const result = await adapter.deleteNote({
        remId: 'delete_target',
        dryRun: false,
        expectedTitle: 'Delete Target',
        expectedDescendantCount: 3,
      });

      expect(result.deleted).toBe(true);
      expect((await parent.getChildrenRem()).map((child) => child._id)).not.toContain(target._id);
    });

    it('should delete a leaf without a descendant count', async () => {
      const leafParent = plugin.addTestRem('delete_leaf_parent', 'Parent');
      const leaf = plugin.addTestRem('delete_leaf', 'Leaf');
      await leaf.setParent(leafParent);
      adapter.updateSettings({ acceptDeleteOperation: true });

      const result = await adapter.deleteNote({ remId: 'delete_leaf', dryRun: false });

      expect(result).toMatchObject({ deleted: true, childCount: 0, descendantCount: 0 });
    });
  });

  describe('insertChildren', () => {
    it('should convert /extra children to Extra Card Detail and /hint children to card hints', async () => {
      const parent = plugin.addTestRem('enhanced_parent', 'Parent');

      const result = await adapter.insertChildren({
        parentRemId: 'enhanced_parent',
        content: '- Question\n  - /hint look at the diagram\n  - /extra extra detail',
        position: 'last',
      });

      // Hint child is consumed (removed); question and /extra detail remain.
      expect(result.remIds).toHaveLength(2);

      const [question] = await parent.getChildrenRem();
      expect(question.text).toEqual([
        { i: 'm', text: 'look at the diagram', 'card-hint-back': true },
        'Question',
      ]);

      const questionChildren = await question.getChildrenRem();
      expect(questionChildren).toHaveLength(1);
      const detail = questionChildren[0];
      expect(detail.text).toEqual(['extra detail']);
      expect(await detail.hasPowerup('x')).toBe(true);

      // The hint is readable back through the full view and never leaks.
      const full = await adapter.readNote({ remId: question._id, view: 'full' });
      expect(full.frontCardHint).toBe('look at the diagram');
      expect(full.title).toBe('Question');
    });

    it('should preserve literal arrows in markdown content instead of creating card delimiters', async () => {
      const parent = plugin.addTestRem('arrow_parent', 'Parent');

      const result = await adapter.insertChildren({
        parentRemId: 'arrow_parent',
        content: 'Water cycle: evaporation → condensation → precipitation',
        position: 'last',
      });

      expect(result.remIds).toHaveLength(1);
      const [child] = await parent.getChildrenRem();
      const read = await adapter.readNote({
        remId: child._id,
        view: 'full',
        contentMode: 'none',
      });

      expect(read.title).toBe('Water cycle: evaporation → condensation → precipitation');
      expect(read.headline).toBe('Water cycle: evaporation → condensation → precipitation');
      expect(read.rawBackText).toEqual([]);
      expect(
        (read.rawText as unknown[]).some(
          (el) => el && typeof el === 'object' && (el as { i?: string }).i === 's'
        )
      ).toBe(false);
    });

    it('should insert children as first children without recreating existing children', async () => {
      const parent = plugin.addTestRem('insert_first_test', 'Parent');
      const oldChild = plugin.addTestRem('old_child_first', 'Old line');
      await oldChild.setParent(parent);

      const result = await adapter.insertChildren({
        parentRemId: 'insert_first_test',
        content: 'New line 1\nNew line 2',
        position: 'first',
      });

      expect(result.remIds).toHaveLength(2);
      const children = await parent.getChildrenRem();
      expect(children.map((c) => c.text?.[0])).toEqual(['New line 1', 'New line 2', 'Old line']);
      expect(children[2]._id).toBe('old_child_first');
    });

    it('should insert children as last children', async () => {
      const parent = plugin.addTestRem('insert_last_test', 'Parent');
      const oldChild = plugin.addTestRem('old_child_last', 'Old line');
      await oldChild.setParent(parent);

      await adapter.insertChildren({
        parentRemId: 'insert_last_test',
        content: 'New line 1\nNew line 2',
        position: 'last',
      });

      const children = await parent.getChildrenRem();
      expect(children.map((c) => c.text?.[0])).toEqual(['Old line', 'New line 1', 'New line 2']);
      expect(children[0]._id).toBe('old_child_last');
    });

    it('should insert children before a sibling', async () => {
      const parent = plugin.addTestRem('insert_before_test', 'Parent');
      const first = plugin.addTestRem('before_first', 'First');
      const second = plugin.addTestRem('before_second', 'Second');
      await first.setParent(parent);
      await second.setParent(parent, 1);

      await adapter.insertChildren({
        parentRemId: 'insert_before_test',
        content: 'Inserted',
        position: 'before',
        siblingRemId: 'before_second',
      });

      const children = await parent.getChildrenRem();
      expect(children.map((c) => c.text?.[0])).toEqual(['First', 'Inserted', 'Second']);
    });

    it('should insert children after a sibling', async () => {
      const parent = plugin.addTestRem('insert_after_test', 'Parent');
      const first = plugin.addTestRem('after_first', 'First');
      const second = plugin.addTestRem('after_second', 'Second');
      await first.setParent(parent);
      await second.setParent(parent, 1);

      await adapter.insertChildren({
        parentRemId: 'insert_after_test',
        content: 'Inserted',
        position: 'after',
        siblingRemId: 'after_first',
      });

      const children = await parent.getChildrenRem();
      expect(children.map((c) => c.text?.[0])).toEqual(['First', 'Inserted', 'Second']);
    });

    it('should insert children with exact Rem references from id tokens', async () => {
      const parent = plugin.addTestRem('insert_ref_parent', 'Parent');
      plugin.addTestRem('insert_ref_target', 'Target');

      await adapter.insertChildren({
        parentRemId: 'insert_ref_parent',
        content: 'Inserted [[id:insert_ref_target]]',
        position: 'last',
      });

      const children = await parent.getChildrenRem();
      expect(children[0].text).toEqual(['Inserted ', { i: 'q', _id: 'insert_ref_target' }]);
    });

    it('should log diagnostic checkpoints for insert children operations', async () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const parent = plugin.addTestRem('insert_debug_parent', 'Parent');

      const result = await adapter.insertChildren({
        parentRemId: 'insert_debug_parent',
        content: 'Inserted',
        position: 'last',
      });

      const messages = logSpy.mock.calls.map((call) => String(call[0]));
      const extractResultsStartIndex = messages.findIndex((message) =>
        message.includes('extract_results:start')
      );
      const extractResultsDoneIndex = messages.findIndex((message) =>
        message.includes('extract_results:done')
      );
      const callbackDoneIndex = messages.findIndex((message) =>
        message.includes('transaction:callback_done')
      );
      const transactionDoneIndex = messages.findIndex((message) =>
        message.includes('transaction:done')
      );

      expect(messages.some((message) => message.includes('insert_children'))).toBe(true);
      expect(messages.some((message) => message.includes('create_tree_with_markdown:start'))).toBe(
        true
      );
      expect(messages.some((message) => message.includes('child_reparent:start'))).toBe(true);
      expect(messages.some((message) => message.includes('dummy_remove:done'))).toBe(true);
      expect(extractResultsStartIndex).toBeGreaterThan(-1);
      expect(extractResultsDoneIndex).toBeGreaterThan(extractResultsStartIndex);
      expect(callbackDoneIndex).toBeGreaterThan(extractResultsDoneIndex);
      expect(transactionDoneIndex).toBeGreaterThan(callbackDoneIndex);

      const children = await parent.getChildrenRem();
      expect(result.titles).toEqual(['Inserted']);
      expect(children.map((child) => child.text?.[0])).toEqual(['Inserted']);

      logSpy.mockRestore();
    });

    it('should reject before and after without siblingRemId', async () => {
      plugin.addTestRem('insert_missing_sibling_test', 'Parent');

      await expect(
        adapter.insertChildren({
          parentRemId: 'insert_missing_sibling_test',
          content: 'Inserted',
          position: 'before',
        })
      ).rejects.toThrow('siblingRemId is required when position is before');
    });

    it('should reject siblingRemId for first and last', async () => {
      plugin.addTestRem('insert_extra_sibling_test', 'Parent');

      await expect(
        adapter.insertChildren({
          parentRemId: 'insert_extra_sibling_test',
          content: 'Inserted',
          position: 'first',
          siblingRemId: 'unused_sibling',
        })
      ).rejects.toThrow('siblingRemId must not be provided when position is first');
    });

    it('should reject a sibling outside the parent', async () => {
      plugin.addTestRem('insert_wrong_parent_test', 'Parent');
      plugin.addTestRem('outside_sibling', 'Outside');

      await expect(
        adapter.insertChildren({
          parentRemId: 'insert_wrong_parent_test',
          content: 'Inserted',
          position: 'before',
          siblingRemId: 'outside_sibling',
        })
      ).rejects.toThrow(
        'Sibling note not found under parent insert_wrong_parent_test: outside_sibling'
      );
    });

    it('should reject invalid positions before inserting children', async () => {
      const parent = plugin.addTestRem('insert_invalid_position_test', 'Parent');
      const sibling = plugin.addTestRem('insert_invalid_position_sibling', 'Sibling');
      await sibling.setParent(parent);

      await expect(
        adapter.insertChildren({
          parentRemId: 'insert_invalid_position_test',
          content: 'Inserted',
          position: 'middle',
          siblingRemId: 'insert_invalid_position_sibling',
        } as unknown as Parameters<typeof adapter.insertChildren>[0])
      ).rejects.toThrow('position must be one of first, last, before, after');

      const children = await parent.getChildrenRem();
      expect(children.map((c) => c.text?.[0])).toEqual(['Sibling']);
    });
  });

  describe('replaceChildren', () => {
    async function createParentWithMetadata(id: string): Promise<{
      parent: MockRem;
      oldChild: MockRem;
      metadataChildIds: string[];
    }> {
      const parent = plugin.addTestRem(id, 'Parent');
      parent.setIsDocumentMock(true);
      parent.setAliasesMock([['Alias One'], ['Alias Two']]);
      await parent.addTag('preserved_tag');
      parent.setTagPropertyValueMock('preserved_property', ['Preserved value']);

      const aliases = await parent.getAliases();
      for (const alias of aliases) {
        await alias.setParent(parent);
      }

      const propertyChild = new MockRem(`${id}_property`, 'Property definition');
      propertyChild.setIsPropertyMock(true);
      await propertyChild.setParent(parent);

      const powerupMetadataChild = new MockRem(`${id}_powerup`, 'Powerup metadata');
      powerupMetadataChild.setPowerupPropertyMock(true);
      await powerupMetadataChild.setParent(parent);

      const oldChild = new MockRem(`${id}_old_child`, 'Old line');
      await oldChild.setParent(parent);

      return {
        parent,
        oldChild,
        metadataChildIds: [
          ...aliases.map((alias) => alias._id),
          propertyChild._id,
          powerupMetadataChild._id,
        ],
      };
    }

    async function expectParentMetadataPreserved(
      parent: MockRem,
      metadataChildIds: string[],
      expectedRemId: string
    ): Promise<void> {
      expect(parent._id).toBe(expectedRemId);
      expect(parent.text).toEqual(['Parent']);
      expect(await parent.isDocument()).toBe(true);
      expect(parent.getTags()).toEqual(['preserved_tag']);
      expect(await parent.getTagPropertyValue('preserved_property')).toEqual(['Preserved value']);
      expect((await parent.getAliases()).map((alias) => alias.text)).toEqual([
        ['Alias One'],
        ['Alias Two'],
      ]);

      const childIds = (await parent.getChildrenRem()).map((child) => child._id);
      expect(childIds).toEqual(expect.arrayContaining(metadataChildIds));
    }

    it('should replace only direct content children and preserve parent metadata', async () => {
      const { parent, oldChild, metadataChildIds } = await createParentWithMetadata('replace_test');
      adapter.updateSettings({ acceptReplaceOperation: true });

      const result = await adapter.replaceChildren({
        parentRemId: 'replace_test',
        content: 'New line 1\nNew line 2',
      });

      expect(result.remIds).toHaveLength(2);
      await expectParentMetadataPreserved(parent, metadataChildIds, 'replace_test');

      const children = await parent.getChildrenRem();
      expect(children.map((child) => child._id)).not.toContain(oldChild._id);
      expect(
        children
          .filter((child) => result.remIds.includes(child._id))
          .map((child) => child.text?.[0])
      ).toEqual(['New line 1', 'New line 2']);
    });

    it('should clear only direct content children when replacement content is empty', async () => {
      const { parent, oldChild, metadataChildIds } =
        await createParentWithMetadata('replace_clear_test');
      adapter.updateSettings({ acceptReplaceOperation: true });

      const result = await adapter.replaceChildren({
        parentRemId: 'replace_clear_test',
        content: '',
      });

      expect(result).toEqual({ titles: [], remIds: [] });
      await expectParentMetadataPreserved(parent, metadataChildIds, 'replace_clear_test');
      expect((await parent.getChildrenRem()).map((child) => child._id)).not.toContain(oldChild._id);
    });

    it('should abort before deleting children when metadata classification fails', async () => {
      const testRem = plugin.addTestRem('replace_classification_failure_test', 'Parent');
      const oldChild = new MockRem('replace_classification_failure_child', 'Old line');
      await oldChild.setParent(testRem);
      vi.spyOn(oldChild, 'isProperty').mockRejectedValueOnce(
        new Error('Metadata classification unavailable')
      );
      adapter.updateSettings({ acceptReplaceOperation: true });

      await expect(
        adapter.replaceChildren({
          parentRemId: 'replace_classification_failure_test',
          content: 'New line',
        })
      ).rejects.toThrow('Metadata classification unavailable');

      expect((await testRem.getChildrenRem()).map((child) => child._id)).toEqual([oldChild._id]);
    });

    it('should reject malformed replacement content without clearing children', async () => {
      const testRem = plugin.addTestRem('replace_malformed_content_test', 'Parent');
      const oldChild = new MockRem('old_child_malformed_content', 'Old line');
      await oldChild.setParent(testRem);
      adapter.updateSettings({ acceptReplaceOperation: true });

      await expect(
        adapter.replaceChildren({
          parentRemId: 'replace_malformed_content_test',
          content: undefined,
        } as unknown as Parameters<typeof adapter.replaceChildren>[0])
      ).rejects.toThrow('content must be a string');

      const children = await testRem.getChildrenRem();
      expect(children).toHaveLength(1);
      expect(children[0]._id).toBe('old_child_malformed_content');
    });

    it('should reject missing id-token references without clearing children', async () => {
      const testRem = plugin.addTestRem('replace_missing_ref_test', 'Parent');
      const oldChild = new MockRem('old_child_missing_ref', 'Old line');
      await oldChild.setParent(testRem);
      adapter.updateSettings({ acceptReplaceOperation: true });

      await expect(
        adapter.replaceChildren({
          parentRemId: 'replace_missing_ref_test',
          content: 'Missing [[id:missing_replace_ref_target]]',
        })
      ).rejects.toThrow('Reference note not found: missing_replace_ref_target');

      const children = await testRem.getChildrenRem();
      expect(children).toHaveLength(1);
      expect(children[0]._id).toBe('old_child_missing_ref');
    });

    it('should reject replace when replace operation is disabled', async () => {
      plugin.addTestRem('replace_disabled_test', 'Parent');
      adapter.updateSettings({ acceptReplaceOperation: false });

      await expect(
        adapter.replaceChildren({
          parentRemId: 'replace_disabled_test',
          content: 'Should fail',
        })
      ).rejects.toThrow('Replace operation is disabled in Automation Bridge settings');
    });

    it('should reject all replacements when write operations are disabled', async () => {
      plugin.addTestRem('replace_write_disabled_test', 'Parent');
      adapter.updateSettings({ acceptWriteOperations: false, acceptReplaceOperation: true });

      await expect(
        adapter.replaceChildren({
          parentRemId: 'replace_write_disabled_test',
          content: 'Should fail',
        })
      ).rejects.toThrow('Write operations are disabled in Automation Bridge settings');
    });
  });

  describe('updateTags', () => {
    it('should add and remove tags by exact Rem ID without name lookup', async () => {
      const testRem = plugin.addTestRem('tag_id_test', 'Tagged note');
      await testRem.addTag('remove_tag_id');
      const addSpy = vi.spyOn(testRem, 'addTag');
      const removeSpy = vi.spyOn(testRem, 'removeTag');

      const result = await adapter.updateTags({
        remId: 'tag_id_test',
        addTagRemIds: ['add_tag_id'],
        removeTagRemIds: ['remove_tag_id'],
      });

      expect(result.remIds).toEqual(['tag_id_test']);
      expect(addSpy).toHaveBeenCalledWith('add_tag_id');
      expect(removeSpy).toHaveBeenCalledWith('remove_tag_id');
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
      expect(testRem.getTags()).toContain('add_tag_id');
      expect(testRem.getTags()).not.toContain('remove_tag_id');
    });

    it('should reject update tags without tag IDs', async () => {
      plugin.addTestRem('empty_tag_update_test', 'Tagged note');

      await expect(
        adapter.updateTags({
          remId: 'empty_tag_update_test',
        })
      ).rejects.toThrow('update_tags requires addTagRemIds or removeTagRemIds');
    });

    it('should reject non-array tag ID inputs', async () => {
      plugin.addTestRem('non_array_tag_update_test', 'Tagged note');

      await expect(
        adapter.updateTags({
          remId: 'non_array_tag_update_test',
          addTagRemIds: 'tag-id',
        } as unknown as Parameters<typeof adapter.updateTags>[0])
      ).rejects.toThrow('addTagRemIds must be an array of strings');
    });

    it('should reject update tags for non-existent note', async () => {
      await expect(
        adapter.updateTags({
          remId: 'missing_tag_update_test',
          addTagRemIds: ['tag_id'],
        })
      ).rejects.toThrow('Note not found: missing_tag_update_test');
    });

    it('should reject all tag updates when write operations are disabled', async () => {
      plugin.addTestRem('tag_write_disabled_test', 'Tagged note');
      adapter.updateSettings({ acceptWriteOperations: false });

      await expect(
        adapter.updateTags({
          remId: 'tag_write_disabled_test',
          addTagRemIds: ['tag_id'],
        })
      ).rejects.toThrow('Write operations are disabled in Automation Bridge settings');
    });

    it('should route built-in powerup tags through addPowerup/removePowerup', async () => {
      plugin.addTestPowerupRem('x', 'powerup_extra_detail_id', 'Extra Card Detail');
      const testRem = plugin.addTestRem('powerup_tag_test', 'Card line');

      await adapter.updateTags({
        remId: 'powerup_tag_test',
        addTagRemIds: ['powerup_extra_detail_id'],
      });

      expect(await testRem.hasPowerup('x')).toBe(true);
      expect(testRem.getTags()).not.toContain('powerup_extra_detail_id');

      await adapter.updateTags({
        remId: 'powerup_tag_test',
        removeTagRemIds: ['powerup_extra_detail_id'],
      });

      expect(await testRem.hasPowerup('x')).toBe(false);
    });

    it('should tolerate unresolved built-in powerup codes when routing powerup tags', async () => {
      plugin.addTestPowerupRem('x', 'powerup_extra_detail_id', 'Extra Card Detail');
      const testRem = plugin.addTestRem('powerup_tag_lookup_test', 'Card line');
      const originalImpl = plugin.powerup.getPowerupByCode.getMockImplementation();
      plugin.powerup.getPowerupByCode.mockImplementation(async (code: string) => {
        if (code === 'g') {
          throw new Error('Cannot find powerup id');
        }
        return originalImpl ? originalImpl(code) : null;
      });

      await adapter.updateTags({
        remId: 'powerup_tag_lookup_test',
        addTagRemIds: ['powerup_extra_detail_id'],
      });

      expect(await testRem.hasPowerup('x')).toBe(true);
    });

    it('should throw for custom powerup tags instead of silently failing', async () => {
      const customPowerup = plugin.addTestRem('custom_powerup_id', 'Custom Powerup');
      customPowerup.setIsPowerupMock(true);
      plugin.addTestRem('custom_powerup_tag_test', 'Card line');

      await expect(
        adapter.updateTags({
          remId: 'custom_powerup_tag_test',
          addTagRemIds: ['custom_powerup_id'],
        })
      ).rejects.toThrow('custom powerup');
    });
  });

  describe('setRemFeatures', () => {
    it('should set and read back extra detail, todo, code, quote, and list features', async () => {
      const testRem = plugin.addTestRem('features_test', 'Feature rem');

      const result = await adapter.setRemFeatures({
        remId: 'features_test',
        isExtraCardDetail: true,
        todoStatus: 'finished',
        codeLanguage: 'typescript',
        isQuote: true,
        isListItem: true,
      });

      expect(result).toEqual({
        remId: 'features_test',
        isExtraCardDetail: true,
        todoStatus: 'Finished',
        codeLanguage: 'typescript',
        isQuote: true,
        isListItem: true,
        multipleChoice: false,
        isCardItem: false,
      });
      expect(await testRem.hasPowerup('x')).toBe(true);
      expect(await testRem.isQuote()).toBe(true);
      expect(await testRem.isListItem()).toBe(true);
    });

    it('should clear todo, code, and extra detail features', async () => {
      const testRem = plugin.addTestRem('features_clear_test', 'Feature rem');
      await adapter.setRemFeatures({
        remId: 'features_clear_test',
        isExtraCardDetail: true,
        todoStatus: 'todo',
        codeLanguage: 'python',
      });

      const result = await adapter.setRemFeatures({
        remId: 'features_clear_test',
        isExtraCardDetail: false,
        todoStatus: 'clear',
        codeLanguage: null,
      });

      expect(result).toEqual({
        remId: 'features_clear_test',
        isExtraCardDetail: false,
        isQuote: false,
        isListItem: false,
        multipleChoice: false,
        isCardItem: false,
      });
      expect(await testRem.hasPowerup('t')).toBe(false);
      expect(await testRem.hasPowerup('cd')).toBe(false);
    });

    it('should apply a template Rem and clear it', async () => {
      const template = plugin.addTestRem('template_rem_id', 'My Template');
      const testRem = plugin.addTestRem('features_template_test', 'Templated rem');
      testRem.setPowerupPropertyRemMock('at', 'Templates', template);

      const applied = await adapter.setRemFeatures({
        remId: 'features_template_test',
        templateRemId: 'template_rem_id',
      });
      expect(applied.templateRemId).toBe('template_rem_id');
      expect(await testRem.hasPowerup('at')).toBe(true);

      const cleared = await adapter.setRemFeatures({
        remId: 'features_template_test',
        templateRemId: null,
      });
      expect(cleared.templateRemId).toBeUndefined();
      expect(await testRem.hasPowerup('at')).toBe(false);
    });

    it('should read AppliedTemplates via getPowerupPropertyAsRichText when getPowerupPropertyAsRem rejects built-in powerups', async () => {
      plugin.addTestRem('template_rt_target', 'My Template');
      const testRem = plugin.addTestRem('features_template_rt_test', 'Templated rem');
      (testRem as unknown as Record<string, unknown>).getPowerupPropertyAsRem = async () => {
        throw new Error(
          'getPowerupPropertyAsRem no longer supports built-in powerups: built-in powerup properties are not represented as Rem anymore. Use getPowerupProperty or getPowerupPropertyAsRichText instead.'
        );
      };
      (testRem as unknown as Record<string, unknown>).getPowerupPropertyAsRichText = async (
        code: string,
        slot: string
      ) => (code === 'at' && slot === 'Templates' ? [{ i: 'q', _id: 'template_rt_target' }] : []);

      const applied = await adapter.setRemFeatures({
        remId: 'features_template_rt_test',
        templateRemId: 'template_rt_target',
      });
      expect(applied.templateRemId).toBe('template_rt_target');

      const read = await adapter.readNote({
        remId: 'features_template_rt_test',
        view: 'full',
        contentMode: 'none',
      });
      expect(read.features?.templateRemId).toBe('template_rt_target');
    });

    it('should require at least one feature field and reject unknown Rems', async () => {
      plugin.addTestRem('features_validation_test', 'Feature rem');

      await expect(adapter.setRemFeatures({ remId: 'features_validation_test' })).rejects.toThrow(
        'set_rem_features requires at least one of'
      );

      await expect(
        adapter.setRemFeatures({ remId: 'missing_features_rem', isQuote: true })
      ).rejects.toThrow('Note not found: missing_features_rem');

      await expect(
        adapter.setRemFeatures({
          remId: 'features_validation_test',
          todoStatus: 'bogus' as never,
        })
      ).rejects.toThrow('todoStatus must be one of todo, finished, clear');
    });

    it('should surface features in full-view reads', async () => {
      plugin.addTestRem('features_full_read_test', 'Feature rem');
      await adapter.setRemFeatures({
        remId: 'features_full_read_test',
        isExtraCardDetail: true,
        todoStatus: 'todo',
      });

      const full = await adapter.readNote({ remId: 'features_full_read_test', view: 'full' });
      expect(full.features).toEqual({
        isExtraCardDetail: true,
        todoStatus: 'Todo',
        isQuote: false,
        isListItem: false,
        multipleChoice: false,
        isCardItem: false,
      });
    });

    it('should set multiple-choice questions, card-item options, and correct answers honestly', async () => {
      plugin.addTestRem('mc_question', 'Which gas?');
      const optionA = plugin.addTestRem('mc_option_a', 'Oxygen');
      const optionB = plugin.addTestRem('mc_option_b', 'Nitrogen');
      await optionA.setParent((await plugin.rem.findOne('mc_question')) as never);
      await optionB.setParent((await plugin.rem.findOne('mc_question')) as never);

      const question = await adapter.setRemFeatures({
        remId: 'mc_question',
        multipleChoice: true,
      });
      expect(question.multipleChoice).toBe(true);
      expect(await (await plugin.rem.findOne('mc_question'))!.hasPowerup('mc')).toBe(true);

      for (const optionId of ['mc_option_a', 'mc_option_b']) {
        const res = await adapter.setRemFeatures({ remId: optionId, isCardItem: true });
        expect(res.isCardItem).toBe(true);
      }
      expect(await optionB.isCardItem()).toBe(true);

      // Setter present on this mock Rem: the correct-answer flag is applied.
      const correct = await adapter.setRemFeatures({
        remId: 'mc_option_b',
        multipleChoiceCorrectAnswer: true,
      });
      expect(correct.multipleChoiceCorrectNote).toBeUndefined();
      expect(optionB.getMultipleChoiceCorrectAnswerMock()).toBe(true);

      // Setter absent (SDK 0.0.46 shape): honest note, no throw, other fields still apply.
      (optionA as unknown as Record<string, unknown>).setIsMultipleChoiceCorrectAnswerCardItem =
        undefined;
      const noted = await adapter.setRemFeatures({
        remId: 'mc_option_a',
        multipleChoiceCorrectAnswer: true,
      });
      expect(noted.multipleChoiceCorrectNote).toContain('does not expose');
      expect(noted.multipleChoiceCorrectNote).toContain('first option');

      const cleared = await adapter.setRemFeatures({
        remId: 'mc_question',
        multipleChoice: false,
      });
      expect(cleared.multipleChoice).toBe(false);
      expect(await (await plugin.rem.findOne('mc_question'))!.hasPowerup('mc')).toBe(false);

      const fullQuestion = await adapter.readNote({
        remId: 'mc_question',
        view: 'full',
        contentMode: 'none',
      });
      expect(fullQuestion.features).toMatchObject({ multipleChoice: false, isCardItem: false });
    });
  });

  describe('getPropertyValues', () => {
    it('should read property values for multiple Rems in order and validate inputs', async () => {
      const property = plugin.addTestRem('property_values_prop', 'Score');
      property.setIsPropertyMock(true);
      property.setPropertyTypeMock('number');
      const rowA = plugin.addTestRem('property_values_row_a', 'Row A');
      plugin.addTestRem('property_values_row_b', 'Row B');
      rowA.setTagPropertyValueMock('property_values_prop', ['42']);
      const plain = plugin.addTestRem('property_values_plain', 'Plain');

      const result = await adapter.getPropertyValues({
        remIds: ['property_values_row_a', 'property_values_row_b'],
        propertyRemId: 'property_values_prop',
      });
      expect(result).toEqual({
        propertyRemId: 'property_values_prop',
        propertyTitle: 'Score',
        propertyType: 'number',
        values: [
          { remId: 'property_values_row_a', value: '42' },
          { remId: 'property_values_row_b', value: '' },
        ],
      });

      await expect(
        adapter.getPropertyValues({ remIds: [], propertyRemId: 'property_values_prop' })
      ).rejects.toThrow('remIds must be a non-empty array of Rem IDs');
      await expect(
        adapter.getPropertyValues({ remIds: ['property_values_row_a'], propertyRemId: 'missing' })
      ).rejects.toThrow('Property not found: missing');
      await expect(
        adapter.getPropertyValues({
          remIds: ['property_values_row_a'],
          propertyRemId: plain._id,
        })
      ).rejects.toThrow(`Rem is not a property: ${plain._id}`);
      await expect(
        adapter.getPropertyValues({
          remIds: ['missing_row'],
          propertyRemId: 'property_values_prop',
        })
      ).rejects.toThrow('Note not found: missing_row');
    });
  });

  describe('setProperty', () => {
    function addTagWithProperty(tagId = 'property_tag_id', propertyId = 'property_id') {
      const tagRem = plugin.addTestRem(tagId, 'Property Tag');
      const propertyRem = plugin.addTestRem(propertyId, 'Property');
      propertyRem.setIsPropertyMock(true);
      propertyRem.setPropertyTypeMock('text');
      return { tagRem, propertyRem };
    }

    it('should set a text property value by exact tag and property Rem IDs', async () => {
      const note = plugin.addTestRem('property_note_id', 'Tagged note');
      const { tagRem, propertyRem } = addTagWithProperty();
      await propertyRem.setParent(tagRem as never);
      const setPropertySpy = vi.spyOn(note, 'setTagPropertyValue');

      const result = await adapter.setProperty({
        remId: 'property_note_id',
        tagRemId: 'property_tag_id',
        propertyRemId: 'property_id',
        value: { kind: 'text', text: 'People' },
      });

      expect(result).toEqual({
        remId: 'property_note_id',
        tagRemId: 'property_tag_id',
        propertyRemId: 'property_id',
        valueKind: 'text',
      });
      expect(note.getTags()).toContain('property_tag_id');
      expect(setPropertySpy).toHaveBeenCalledWith('property_id', ['People']);
      expect(await note.getTagPropertyValue('property_id')).toEqual(['People']);
    });

    it('should set text property values with exact Rem references from id tokens', async () => {
      const note = plugin.addTestRem('property_text_ref_note_id', 'Tagged note');
      const { tagRem, propertyRem } = addTagWithProperty(
        'property_text_ref_tag_id',
        'property_text_ref_property_id'
      );
      await propertyRem.setParent(tagRem as never);
      plugin.addTestRem('property_text_ref_target_id', 'Target');

      await adapter.setProperty({
        remId: 'property_text_ref_note_id',
        tagRemId: 'property_text_ref_tag_id',
        propertyRemId: 'property_text_ref_property_id',
        value: { kind: 'text', text: 'See [[id:property_text_ref_target_id]]' },
      });

      expect(await note.getTagPropertyValue('property_text_ref_property_id')).toEqual([
        'See ',
        { i: 'q', _id: 'property_text_ref_target_id' },
      ]);
    });

    it('should set a Rem reference property value', async () => {
      const note = plugin.addTestRem('reference_property_note_id', 'Tagged note');
      const { tagRem, propertyRem } = addTagWithProperty(
        'reference_property_tag_id',
        'reference_property_id'
      );
      propertyRem.setPropertyTypeMock('single_select');
      await propertyRem.setParent(tagRem as never);
      plugin.addTestRem('property_value_rem_id', 'People');

      const result = await adapter.setProperty({
        remId: 'reference_property_note_id',
        tagRemId: 'reference_property_tag_id',
        propertyRemId: 'reference_property_id',
        value: { kind: 'rem_reference', remId: 'property_value_rem_id' },
      });

      expect(result.valueKind).toBe('rem_reference');
      expect(await note.getTagPropertyValue('reference_property_id')).toEqual([
        { i: 'q', _id: 'property_value_rem_id' },
      ]);
    });

    it('should set a Rem reference property value with an alias reference', async () => {
      const note = plugin.addTestRem('alias_reference_property_note_id', 'Tagged note');
      const { tagRem, propertyRem } = addTagWithProperty(
        'alias_reference_property_tag_id',
        'alias_reference_property_id'
      );
      propertyRem.setPropertyTypeMock('single_select');
      await propertyRem.setParent(tagRem as never);
      const target = plugin.addTestRem('alias_reference_target_id', 'Target');
      target.setAliasesMock([['Target Alias']]);
      const aliasRems = await target.getAliases();

      const result = await adapter.setProperty({
        remId: 'alias_reference_property_note_id',
        tagRemId: 'alias_reference_property_tag_id',
        propertyRemId: 'alias_reference_property_id',
        value: {
          kind: 'rem_reference',
          remId: 'alias_reference_target_id',
          aliasId: aliasRems[0]._id,
        },
      });

      expect(result.valueKind).toBe('rem_reference');
      expect(await note.getTagPropertyValue('alias_reference_property_id')).toEqual([
        '',
        {
          i: 'q',
          _id: 'alias_reference_target_id',
          aliasId: 'alias_reference_target_id_alias_0',
          pin: false,
        },
        '',
      ]);
    });

    it('should reject a Rem reference alias that does not belong to the referenced Rem', async () => {
      plugin.addTestRem('alias_mismatch_property_note_id', 'Tagged note');
      const { tagRem, propertyRem } = addTagWithProperty(
        'alias_mismatch_property_tag_id',
        'alias_mismatch_property_id'
      );
      await propertyRem.setParent(tagRem as never);
      plugin.addTestRem('alias_mismatch_target_id', 'Target');
      const other = plugin.addTestRem('alias_mismatch_other_id', 'Other');
      other.setAliasesMock([['Other Alias']]);

      await expect(
        adapter.setProperty({
          remId: 'alias_mismatch_property_note_id',
          tagRemId: 'alias_mismatch_property_tag_id',
          propertyRemId: 'alias_mismatch_property_id',
          value: {
            kind: 'rem_reference',
            remId: 'alias_mismatch_target_id',
            aliasId: 'alias_mismatch_other_id_alias_0',
          },
        })
      ).rejects.toThrow(
        'Alias alias_mismatch_other_id_alias_0 is not an alias of rem alias_mismatch_target_id'
      );
    });

    it('should clear a property value', async () => {
      const note = plugin.addTestRem('clear_property_note_id', 'Tagged note');
      const { tagRem, propertyRem } = addTagWithProperty(
        'clear_property_tag_id',
        'clear_property_id'
      );
      await propertyRem.setParent(tagRem as never);
      note.setTagPropertyValueMock('clear_property_id', ['Existing']);
      const setSpy = vi.spyOn(note, 'setTagPropertyValue');

      const result = await adapter.setProperty({
        remId: 'clear_property_note_id',
        tagRemId: 'clear_property_tag_id',
        propertyRemId: 'clear_property_id',
        value: { kind: 'clear' },
      });

      expect(result.valueKind).toBe('clear');
      // Live SDK hangs on undefined; clear must send an empty array.
      expect(setSpy).toHaveBeenCalledWith('clear_property_id', []);
      expect(await note.getTagPropertyValue('clear_property_id')).toEqual([]);
    });

    it('should reject property IDs that are not property children of the tag', async () => {
      plugin.addTestRem('mismatch_property_note_id', 'Tagged note');
      const tagRem = plugin.addTestRem('mismatch_property_tag_id', 'Property Tag');
      const otherProperty = new MockRem('mismatch_property_id', 'Property');
      otherProperty.setIsPropertyMock(true);
      await otherProperty.setParent(new MockRem('other_tag_id', 'Other Tag') as never);
      tagRem.setTaggedRemsMock([]);

      await expect(
        adapter.setProperty({
          remId: 'mismatch_property_note_id',
          tagRemId: 'mismatch_property_tag_id',
          propertyRemId: 'mismatch_property_id',
          value: { kind: 'text', text: 'People' },
        })
      ).rejects.toThrow(
        'Property mismatch_property_id is not a property child of tag mismatch_property_tag_id'
      );
    });

    it('should reject missing referenced Rem values', async () => {
      plugin.addTestRem('missing_reference_property_note_id', 'Tagged note');
      const { tagRem, propertyRem } = addTagWithProperty(
        'missing_reference_property_tag_id',
        'missing_reference_property_id'
      );
      await propertyRem.setParent(tagRem as never);

      await expect(
        adapter.setProperty({
          remId: 'missing_reference_property_note_id',
          tagRemId: 'missing_reference_property_tag_id',
          propertyRemId: 'missing_reference_property_id',
          value: { kind: 'rem_reference', remId: 'missing_value_rem_id' },
        })
      ).rejects.toThrow('Reference note not found: missing_value_rem_id');
    });

    it('should reject property writes when write operations are disabled', async () => {
      plugin.addTestRem('property_write_disabled_note_id', 'Tagged note');
      adapter.updateSettings({ acceptWriteOperations: false });

      await expect(
        adapter.setProperty({
          remId: 'property_write_disabled_note_id',
          tagRemId: 'property_write_disabled_tag_id',
          propertyRemId: 'property_write_disabled_property_id',
          value: { kind: 'text', text: 'People' },
        })
      ).rejects.toThrow('Write operations are disabled in Automation Bridge settings');
    });
  });

  describe('getStatus', () => {
    it('should return status information', async () => {
      adapter.updateSettings({
        acceptWriteOperations: false,
        acceptReplaceOperation: true,
        acceptDeleteOperation: true,
      });
      const status = await adapter.getStatus();

      expect(status.connected).toBe(true);
      expect(status.pluginVersion).toBeDefined();
      expect(typeof status.pluginVersion).toBe('string');
      expect(status.acceptWriteOperations).toBe(false);
      expect(status.acceptReplaceOperation).toBe(true);
      expect(status.acceptDeleteOperation).toBe(true);
      expect(status).not.toHaveProperty('capabilities');
    });

    it('should expose built-in powerup Rem IDs for exact-ID tag workflows', async () => {
      plugin.addTestPowerupRem('x', 'powerup_extra_detail_rem_id', 'Extra Card Detail');
      plugin.addTestPowerupRem('cd', 'powerup_code_rem_id', 'Code');
      plugin.addTestPowerupRem('t', 'powerup_todo_rem_id', 'Todo');
      plugin.addTestPowerupRem('mc', 'powerup_multiple_choice_rem_id', 'Multiple Choice');

      const status = await adapter.getStatus();

      expect(status.powerupRemIds).toEqual({
        x: 'powerup_extra_detail_rem_id',
        cd: 'powerup_code_rem_id',
        t: 'powerup_todo_rem_id',
        mc: 'powerup_multiple_choice_rem_id',
      });
    });

    it('should retry powerupRemIds lookup after an empty transient failure', async () => {
      const original = plugin.powerup.getPowerupByCode;
      let calls = 0;
      plugin.powerup.getPowerupByCode = vi.fn(async (code: string) => {
        calls += 1;
        if (calls <= 5) {
          throw new Error('KB still syncing');
        }
        return original.call(plugin.powerup, code);
      });
      plugin.addTestPowerupRem('x', 'retry_powerup_x', 'Extra Card Detail');

      const first = await adapter.getStatus();
      expect(first.powerupRemIds).toEqual({});

      const second = await adapter.getStatus();
      expect(second.powerupRemIds).toEqual({ x: 'retry_powerup_x' });
    });
  });

  describe('Text conversion', () => {
    it('should extract plain text from RichTextInterface', async () => {
      const testRem = plugin.addTestRem('text_test', 'Simple text');
      testRem.text = ['Simple text'];

      const result = await adapter.readNote({ remId: 'text_test' });
      expect(result.title).toBe('Simple text');
    });

    it('should handle empty RichText', async () => {
      const testRem = plugin.addTestRem('empty_text', '');
      testRem.text = [];

      const result = await adapter.readNote({ remId: 'empty_text' });
      expect(result.title).toBe('');
    });

    it('should handle complex RichText elements', async () => {
      const testRem = plugin.addTestRem('complex_text', 'Complex');
      testRem.text = ['Part 1 ', { text: 'Part 2', bold: true }, ' Part 3'] as unknown as string[];

      const result = await adapter.readNote({ remId: 'complex_text' });
      expect(result.title).toContain('Part 1');
      expect(result.title).toContain('Part 2');
      expect(result.title).toContain('Part 3');
    });
  });

  describe('createTable and createTableRow', () => {
    it('should create a table with tag, table Rem, and property columns', async () => {
      const parent = plugin.addTestRem('table_create_parent', 'Parent');
      const result = await adapter.createTable({
        title: 'Projects',
        parentRemId: 'table_create_parent',
        columns: [
          { name: 'Status', type: 'text' },
          { name: 'Score', type: 'number' },
        ],
      });

      expect(result.title).toBe('Projects');
      expect(result.columns).toHaveLength(2);
      expect(result.columns[0]).toMatchObject({
        name: 'Status',
        requestedType: 'text',
        typeApplied: true,
      });
      expect(result.columns[1]).toMatchObject({
        name: 'Score',
        requestedType: 'number',
        typeApplied: false,
      });
      const tableRem = await plugin.rem.findOne(result.tableRemId);
      const portalRem = await plugin.rem.findOne(result.tablePortalRemId!);
      expect(tableRem).toBeTruthy();
      expect(tableRem!.text).toEqual(['Projects']);
      expect(portalRem).toBeTruthy();
      expect(await portalRem!.isTable()).toBe(true);
      expect((await parent.getChildrenRem()).map((child) => child._id)).toEqual(
        expect.arrayContaining([result.tableRemId, result.tablePortalRemId!])
      );
      const property = await plugin.rem.findOne(result.columns[0].propertyId);
      expect(await property!.isProperty()).toBe(true);
    });

    it('should reject createTable without columns or with a missing parent', async () => {
      await expect(adapter.createTable({ title: 'T', columns: [] })).rejects.toThrow(
        'columns must contain at least one property definition'
      );
      await expect(
        adapter.createTable({
          title: 'T',
          columns: [{ name: 'A' }],
          parentRemId: 'missing_table_parent',
        })
      ).rejects.toThrow('Parent note not found: missing_table_parent');
    });

    it('should normalize column type aliases, reject unsupported types, and explain unsupported SDK types', async () => {
      const result = await adapter.createTable({
        title: 'Typed',
        columns: [
          { name: 'Select', type: 'single-select' },
          { name: 'Count', type: 'Number' },
        ],
      });
      expect(result.columns[0]).toMatchObject({
        requestedType: 'single_select',
        actualType: 'text',
        typeApplied: false,
      });
      expect(result.columns[0].typeNote).toContain('does not expose a property-type setter');
      expect(result.columns[1]).toMatchObject({
        requestedType: 'number',
        actualType: 'text',
        typeApplied: false,
      });
      expect(result.columns[1].typeNote).toContain('does not expose a property-type setter');

      const remsBefore = plugin.rem.createRem.mock.calls.length;
      await expect(
        adapter.createTable({ title: 'Bad', columns: [{ name: 'X', type: 'currency' }] })
      ).rejects.toThrow('Unsupported column type: currency');
      expect(plugin.rem.createRem.mock.calls.length).toBe(remsBefore);

      const originalCreateRem = plugin.rem.createRem.getMockImplementation()!;
      plugin.rem.createRem.mockImplementation(async () => {
        const rem = await originalCreateRem();
        (rem as unknown as Record<string, unknown>).setPropertyType = async (type: string) => {
          rem.setPropertyTypeMock(type);
        };
        return rem;
      });
      try {
        const typed = await adapter.createTable({
          title: 'Set via SDK',
          columns: [
            { name: 'Status', type: 'text' },
            { name: 'Score', type: 'number' },
          ],
        });
        expect(typed.columns[0]).toMatchObject({
          requestedType: 'text',
          actualType: 'text',
          typeApplied: true,
        });
        expect(typed.columns[0].typeNote).toBeUndefined();
        expect(typed.columns[1]).toMatchObject({
          requestedType: 'number',
          actualType: 'number',
          typeApplied: true,
        });
        expect(typed.columns[1].typeNote).toBeUndefined();
      } finally {
        plugin.rem.createRem.mockImplementation(originalCreateRem);
      }
    });

    it('should remove the portal view Rem if column creation fails in createTable', async () => {
      let createdCount = 0;
      const originalCreateRem = plugin.rem.createRem.getMockImplementation()!;
      const originalCreateTable = plugin.rem.createTable.getMockImplementation()!;
      let tagRemoveSpy: ReturnType<typeof vi.spyOn> | undefined;
      let portalRemoveSpy: ReturnType<typeof vi.spyOn> | undefined;
      plugin.rem.createRem.mockImplementation(async () => {
        createdCount += 1;
        if (createdCount === 2) {
          throw new Error('Column creation failed');
        }
        const rem = await originalCreateRem();
        tagRemoveSpy = vi.spyOn(rem, 'remove');
        return rem;
      });
      plugin.rem.createTable.mockImplementation(async (tagRem) => {
        const portal = await originalCreateTable(tagRem);
        if (portal) portalRemoveSpy = vi.spyOn(portal, 'remove');
        return portal;
      });
      try {
        await expect(
          adapter.createTable({ title: 'FailTable', columns: [{ name: 'Col' }] })
        ).rejects.toThrow('Column creation failed');
        expect(tagRemoveSpy).toHaveBeenCalledTimes(1);
        expect(portalRemoveSpy).toHaveBeenCalledTimes(1);
      } finally {
        plugin.rem.createRem.mockImplementation(originalCreateRem);
        plugin.rem.createTable.mockImplementation(originalCreateTable);
      }
    });

    it('should reject createTable when writes are disabled', async () => {
      adapter.updateSettings({ acceptWriteOperations: false });

      await expect(adapter.createTable({ title: 'T', columns: [{ name: 'A' }] })).rejects.toThrow(
        'Write operations are disabled in Automation Bridge settings'
      );
    });

    it('should create a table row with initial property values and validate property IDs', async () => {
      const table = await plugin.rem.createTable();
      await table.setText(['Rows']);
      const property = await plugin.rem.createRem();
      await property.setText(['Status']);
      await property.setIsProperty(true);
      await property.setParent(table);

      const result = await adapter.createTableRow({
        tableRemId: table._id,
        title: 'Row One',
        values: { [property._id]: { kind: 'text', text: 'Active' } },
      });
      const row = await plugin.rem.findOne(result.remId);

      expect(row!.getTags()).toContain(table._id);
      expect(await row!.getTagPropertyValue(property._id)).toEqual(['Active']);
      expect(result.propertyIds).toEqual([property._id]);

      await expect(
        adapter.createTableRow({
          tableRemId: table._id,
          title: 'Row Two',
          values: { bogus_property: { kind: 'text', text: 'x' } },
        })
      ).rejects.toThrow(`Property bogus_property is not a property child of table ${table._id}`);
    });

    it('should reject creating a row for a non-table Rem without properties', async () => {
      plugin.addTestRem('not_a_table_rem', 'Plain');

      await expect(
        adapter.createTableRow({ tableRemId: 'not_a_table_rem', title: 'Row' })
      ).rejects.toThrow('Table not found: not_a_table_rem');
    });
  });

  describe('managePortal', () => {
    it('should create, add, read, and remove portal inclusions without reparenting', async () => {
      const parent = plugin.addTestRem('portal_parent_test', 'Portal parent');
      const source = plugin.addTestRem('portal_source_test', 'Source');
      const created = await adapter.managePortal({
        operation: 'create',
        title: 'Portal Title',
        parentRemId: parent._id,
      });

      expect(created.portalRemId).toBeTruthy();
      await adapter.managePortal({
        operation: 'add',
        portalRemId: created.portalRemId,
        remId: source._id,
      });
      const read = await adapter.managePortal({
        operation: 'read',
        portalRemId: created.portalRemId,
      });
      expect(read.includedRems).toEqual([{ remId: source._id, title: 'Source' }]);
      expect(await source.getParentRem()).toBeUndefined();

      await adapter.managePortal({
        operation: 'remove',
        portalRemId: created.portalRemId,
        remId: source._id,
      });
      const afterRemove = await adapter.managePortal({
        operation: 'read',
        portalRemId: created.portalRemId,
      });
      expect(afterRemove.includedRems).toEqual([]);
    });

    it('should allow read without writes and reject writes when disabled', async () => {
      const created = await adapter.managePortal({ operation: 'create', title: 'Gate portal' });
      adapter.updateSettings({ acceptWriteOperations: false });

      const read = await adapter.managePortal({
        operation: 'read',
        portalRemId: created.portalRemId,
      });
      expect(read.portalRemId).toBe(created.portalRemId);
      await expect(adapter.managePortal({ operation: 'create', title: 'Nope' })).rejects.toThrow(
        'Write operations are disabled in Automation Bridge settings'
      );
    });

    it('should reject non-portal targets and invalid operations', async () => {
      const plain = plugin.addTestRem('portal_plain_target', 'Plain Rem');

      await expect(
        adapter.managePortal({ operation: 'read', portalRemId: plain._id })
      ).rejects.toThrow(`Portal not found: ${plain._id}`);
      await expect(adapter.managePortal({ operation: 'bogus' as never })).rejects.toThrow(
        'operation must be one of create, add, remove, read'
      );
    });
  });

  describe('createLinkRem', () => {
    it('should create an external link Rem with title under a parent', async () => {
      const parent = plugin.addTestRem('link_test_parent', 'Links');
      const result = await adapter.createLinkRem({
        url: 'https://example.com/resource',
        title: 'Example Resource',
        parentRemId: parent._id,
      });

      expect(result.url).toBe('https://example.com/resource');
      expect(result.title).toBe('Example Resource');
      expect(plugin.rem.createLinkRem).toHaveBeenCalledWith('https://example.com/resource', false);
      const created = await plugin.rem.findOne(result.remId);
      expect(created).toBeTruthy();
      expect((await parent.getChildrenRem()).map((child) => child._id)).toContain(result.remId);
    });

    it('should reject non-http URLs and missing parents before creating a Rem', async () => {
      const callsBefore = plugin.rem.createLinkRem.mock.calls.length;

      await expect(adapter.createLinkRem({ url: 'file:///tmp/secret.txt' })).rejects.toThrow(
        'valid http(s) URL'
      );
      await expect(adapter.createLinkRem({ url: 'not a url' })).rejects.toThrow(
        'valid http(s) URL'
      );
      expect(plugin.rem.createLinkRem).toHaveBeenCalledTimes(callsBefore);

      await expect(
        adapter.createLinkRem({ url: 'https://example.com', parentRemId: 'missing_link_parent' })
      ).rejects.toThrow('Parent note not found: missing_link_parent');
    });
  });

  describe('updateNote rich text tokens and merge', () => {
    it('should build rich text from text, rem, image, link, and code tokens', async () => {
      plugin.addTestRem('token_target_rem', 'Target');
      const rem = plugin.addTestRem('token_rem', 'Old');

      const result = await adapter.updateNote({
        remId: 'token_rem',
        richText: [
          { type: 'text', value: 'See ' },
          { type: 'rem', remId: 'token_target_rem' },
          { type: 'image', url: 'https://example.com/image.png', width: 320 },
          { type: 'link', value: 'Docs', url: 'https://example.com/docs' },
          { type: 'code', value: 'print(1)', language: 'python' },
        ],
        richTextBack: [{ type: 'text', value: 'Answer' }],
      });

      expect(result.remIds).toEqual(['token_rem']);
      expect(rem.text).toEqual([
        'See ',
        expect.objectContaining({ i: 'q', _id: 'token_target_rem' }),
        expect.objectContaining({ i: 'i', url: 'https://example.com/image.png', width: 320 }),
        expect.objectContaining({ text: 'Docs', qId: 'https://example.com/docs' }),
        expect.objectContaining({ text: 'print(1)', code: true, language: 'python' }),
      ]);
      expect(rem.backText).toEqual(['Answer']);
      const read = await adapter.readNote({
        remId: 'token_rem',
        view: 'full',
        contentMode: 'none',
      });
      expect(read.title).toContain('`print(1)`');
    });

    it('should reject combining title and richText, invalid tokens, and non-http URLs', async () => {
      plugin.addTestRem('token_reject_rem', 'Note');

      await expect(
        adapter.updateNote({
          remId: 'token_reject_rem',
          title: 'T',
          richText: [{ type: 'text', value: 'x' }],
        })
      ).rejects.toThrow('richText and title cannot be used together');
      await expect(adapter.updateNote({ remId: 'token_reject_rem', richText: [] })).rejects.toThrow(
        'richText must be a non-empty array of rich text tokens'
      );
      await expect(
        adapter.updateNote({
          remId: 'token_reject_rem',
          richText: [{ type: 'bogus' as never, value: 'x' }],
        })
      ).rejects.toThrow('Unsupported rich text token type: bogus');
      await expect(
        adapter.updateNote({
          remId: 'token_reject_rem',
          richText: [{ type: 'image', url: 'file:///tmp/x.png' }],
        })
      ).rejects.toThrow('valid http(s) URL');
      await expect(
        adapter.updateNote({
          remId: 'token_reject_rem',
          richText: [{ type: 'rem', remId: 'missing_token_target' }],
        })
      ).rejects.toThrow('Reference note not found: missing_token_target');
    });

    it('should merge another Rem into the target and reject invalid merge sources', async () => {
      const target = plugin.addTestRem('merge_target', 'Target');
      plugin.addTestRem('merge_source', 'Source');

      await adapter.updateNote({ remId: 'merge_target', mergeFromRemId: 'merge_source' });
      expect(target.getMergedFrom()).toEqual(['merge_source']);

      await expect(
        adapter.updateNote({ remId: 'merge_target', mergeFromRemId: 'missing_merge_source' })
      ).rejects.toThrow('mergeFromRemId not found: missing_merge_source');
      await expect(
        adapter.updateNote({ remId: 'merge_target', mergeFromRemId: 'merge_target' })
      ).rejects.toThrow('mergeFromRemId must differ from remId');
    });
  });

  describe('setRichText', () => {
    it('should set multi-line formatted raw rich text on a plain Rem', async () => {
      const rem = plugin.addTestRem('rich_text_rem', 'Old');
      const input = [
        'Line 1\nLine 2 ',
        { i: 'm' as const, text: 'bold red', b: true, tc: 1 },
        { i: 'm' as const, text: ' link', url: 'https://example.com' },
      ];

      const result = await adapter.setRichText({ remId: 'rich_text_rem', richText: input });

      expect(result.elementCount).toBe(3);
      expect(result.title).toContain('Line 1');
      expect(rem.text).toEqual(input);
    });

    it('should validate qId links (http URL or existing Rem ID) and reject ambiguous or broken targets', async () => {
      const rem = plugin.addTestRem('rich_text_qid_rem', 'Old');
      plugin.addTestRem('fn_target', 'Footnote target');

      const input = [
        { i: 'm' as const, text: '1', sup: true, qId: 'fn_target' },
        ' ',
        { i: 'm' as const, text: 'docs', qId: 'https://example.com/docs' },
      ];
      const result = await adapter.setRichText({ remId: 'rich_text_qid_rem', richText: input });
      expect(result.elementCount).toBe(3);
      expect(rem.text).toEqual(input);

      await expect(
        adapter.setRichText({
          remId: 'rich_text_qid_rem',
          richText: [{ i: 'm', text: 'x', url: 'https://example.com', qId: 'fn_target' }],
        })
      ).rejects.toThrow('cannot specify both url and qId');
      await expect(
        adapter.setRichText({
          remId: 'rich_text_qid_rem',
          richText: [{ i: 'm', text: 'x', qId: 'javascript:alert(1)' }],
        })
      ).rejects.toThrow();
      await expect(
        adapter.setRichText({
          remId: 'rich_text_qid_rem',
          richText: [{ i: 'm', text: 'x', qId: 'missing_rem_id' }],
        })
      ).rejects.toThrow('Reference note not found: missing_rem_id');
      await expect(
        adapter.setRichText({
          remId: 'rich_text_qid_rem',
          richText: [{ i: 'm', text: 'x', qId: '' }],
        })
      ).rejects.toThrow('richText[0].qId must be a non-empty string');
    });

    it('should preserve Indian Constitution Preamble superscript qId links, soft newlines, and literal brackets', async () => {
      const preamble = plugin.addTestRem('preamble_scratch', 'Placeholder');
      const fn1 = plugin.addTestRem(
        'fn_1',
        '1: Subs. by the Constitution (Forty-second Amendment) Act, 1976, sec. 2(a).'
      );
      const fn2 = plugin.addTestRem(
        'fn_2',
        '2: Subs. by the Constitution (Forty-second Amendment) Act, 1976, sec. 2(b).'
      );
      await fn1.setParent(preamble);
      await fn2.setParent(preamble);

      const richText = [
        { i: 'm' as const, b: true, text: 'WE, THE PEOPLE OF INDIA' },
        ', having solemnly resolved to constitute India into a ',
        { i: 'm' as const, sup: true, qId: fn1._id, text: '1' },
        { i: 'm' as const, b: true, text: '[SOVEREIGN SOCIALIST SECULAR DEMOCRATIC REPUBLIC]' },
        ' and to secure to all its citizens:\n',
        { i: 'm' as const, b: true, text: 'JUSTICE' },
        ', social, economic and political;\n',
        { i: 'm' as const, b: true, text: 'LIBERTY' },
        ' of thought, expression, belief, faith and worship;\n',
        { i: 'm' as const, b: true, text: 'EQUALITY' },
        ' of status and of opportunity;\nand to promote among them all\n',
        { i: 'm' as const, b: true, text: 'FRATERNITY' },
        ' assuring the dignity of the individual and the ',
        { i: 'm' as const, sup: true, qId: fn2._id, text: '2' },
        '[unity and integrity of the Nation];\n',
        { i: 'm' as const, b: true, text: 'IN OUR CONSTITUENT ASSEMBLY' },
        ' this twenty-sixth day of November, 1949, do ',
        {
          i: 'm' as const,
          b: true,
          text: 'HEREBY ADOPT, ENACT AND GIVE TO OURSELVES THIS CONSTITUTION',
        },
        '.',
      ];

      const updated = await adapter.setRichText({ remId: preamble._id, richText });
      const read = await adapter.readNote({
        remId: preamble._id,
        view: 'full',
        contentMode: 'none',
      });

      expect(updated.title).toBe(read.title);
      expect(read.rawText).toEqual(richText);
      expect((read.title.match(/\n/g) ?? []).length).toBe(6);
      expect(read.title).toContain(
        '<sup>1</sup>**[SOVEREIGN SOCIALIST SECULAR DEMOCRATIC REPUBLIC]**'
      );
      expect(read.title).toContain('<sup>2</sup>[unity and integrity of the Nation];');
      expect(read.title).not.toContain('](http');
      expect(read.inlineRefs).toEqual([
        { text: '1', targetRemId: fn1._id, kind: 'rem' },
        { text: '2', targetRemId: fn2._id, kind: 'rem' },
      ]);
    });

    it('should refuse Rems holding flashcard data', async () => {
      const cloze = plugin.addTestRem('rich_text_cloze', '');
      cloze.text = ['The answer is ', { i: 'm', text: '42', cId: 'c1' }] as unknown as string[];
      const basic = plugin.addTestRem('rich_text_basic', 'Q');
      basic.backText = ['A'];

      await expect(
        adapter.setRichText({ remId: 'rich_text_cloze', richText: ['x'] })
      ).rejects.toThrow('Refused: rem holds flashcard data');
      await expect(
        adapter.setRichText({ remId: 'rich_text_basic', richText: ['x'] })
      ).rejects.toThrow('Refused: rem holds flashcard data');
    });

    it('should reject unsupported fields and malformed elements', async () => {
      plugin.addTestRem('rich_text_validation', 'Note');

      await expect(
        adapter.setRichText({ remId: 'rich_text_validation', richText: [] })
      ).rejects.toThrow('richText must be a non-empty array');
      await expect(
        adapter.setRichText({
          remId: 'rich_text_validation',
          richText: [{ i: 'q', text: 'x' } as never],
        })
      ).rejects.toThrow("i must be 'm'");
      await expect(
        adapter.setRichText({
          remId: 'rich_text_validation',
          richText: [{ i: 'm', text: 'x', cId: 'bad' } as never],
        })
      ).rejects.toThrow('unsupported field: cId');
      await expect(
        adapter.setRichText({
          remId: 'rich_text_validation',
          richText: [{ i: 'm', text: 'x', b: 'yes' } as never],
        })
      ).rejects.toThrow('.b must be a boolean');
    });
  });

  describe('setImageSize', () => {
    it('should resize images in a Rem with width and proportional height', async () => {
      const rem = plugin.addTestRem('image_size_rem', '');
      rem.text = [
        { i: 'i', url: 'https://example.com/a.png', width: 100, height: 50 },
        ' text',
      ] as unknown as string[];

      const result = await adapter.setImageSize({ remId: 'image_size_rem', width: 300 });

      expect(result.imagesResized).toBe(1);
      expect(rem.text[0]).toMatchObject({ i: 'i', width: 300, height: 150 });
      expect(result.items[0]).toMatchObject({
        remId: 'image_size_rem',
        width: 300,
        height: 150,
      });
    });

    it('should set explicit height and remove percent', async () => {
      const rem = plugin.addTestRem('image_size_explicit', '');
      rem.text = [{ i: 'i', url: 'https://example.com/a.png', percent: 50 }] as unknown as string[];

      await adapter.setImageSize({ remId: 'image_size_explicit', width: 200, height: 80 });

      expect(rem.text[0]).toMatchObject({ width: 200, height: 80 });
      expect(rem.text[0]).not.toHaveProperty('percent');
    });

    it('should assign widths to unsized descendant images and skip sized/card Rems', async () => {
      const root = plugin.addTestRem('image_under_root', 'Root');
      const child1 = plugin.addTestRem('image_under_child1', '');
      child1.text = [{ i: 'i', url: 'https://example.com/1.png' }] as unknown as string[];
      await child1.setParent(root);
      const child2 = plugin.addTestRem('image_under_child2', '');
      child2.text = [
        { i: 'i', url: 'https://example.com/2.png', width: 100 },
      ] as unknown as string[];
      await child2.setParent(root);
      const cardChild = plugin.addTestRem('image_under_card', '');
      cardChild.text = [{ i: 'i', url: 'https://example.com/3.png' }] as unknown as string[];
      cardChild.backText = ['answer'];
      await cardChild.setParent(root);
      const child4 = plugin.addTestRem('image_under_child4', '');
      child4.text = [{ i: 'i', url: 'https://example.com/4.png' }] as unknown as string[];
      await child4.setParent(root);

      const result = await adapter.setImageSize({
        remId: 'image_under_root',
        scope: 'descendants',
        widths: [250, 350],
      });

      expect(result.items).toEqual([
        { remId: 'image_under_child1', width: 250 },
        { remId: 'image_under_child4', width: 350 },
      ]);
      expect(child1.text[0]).toMatchObject({ width: 250 });
      expect(child2.text[0]).toMatchObject({ width: 100 });
      expect(cardChild.text[0]).not.toHaveProperty('width');
      expect(child4.text[0]).toMatchObject({ width: 350 });
    });

    it('should validate scope parameters', async () => {
      plugin.addTestRem('image_size_validation', 'Note');

      await expect(adapter.setImageSize({ remId: 'image_size_validation' })).rejects.toThrow(
        'width must be a positive number'
      );
      await expect(
        adapter.setImageSize({ remId: 'image_size_validation', scope: 'descendants' })
      ).rejects.toThrow('widths must be a non-empty array');
      await expect(
        adapter.setImageSize({
          remId: 'image_size_validation',
          scope: 'descendants',
          widths: [100],
          width: 50,
        })
      ).rejects.toThrow('scope "descendants" accepts widths only');
    });
  });

  describe('setFontSize and addSource', () => {
    it('should set and clear font size with readback', async () => {
      plugin.addTestRem('font_size_rem', 'Heading');

      const set = await adapter.setFontSize({ remId: 'font_size_rem', size: 'H2' });
      expect(set.fontSize).toBe('H2');
      const cleared = await adapter.setFontSize({ remId: 'font_size_rem', size: null });
      expect(cleared.fontSize).toBeNull();
      await expect(
        adapter.setFontSize({ remId: 'font_size_rem', size: 'H4' as never })
      ).rejects.toThrow('size must be one of H1, H2, H3, or null');
    });

    it('should add a source Rem and return the source list', async () => {
      plugin.addTestRem('source_target', 'Target');
      plugin.addTestRem('source_pdf', 'PDF Source');

      const result = await adapter.addSource({
        remId: 'source_target',
        sourceRemId: 'source_pdf',
      });

      expect(result.sourceRemId).toBe('source_pdf');
      expect(result.sources).toEqual([{ remId: 'source_pdf', title: 'PDF Source' }]);
      await expect(
        adapter.addSource({ remId: 'source_target', sourceRemId: 'source_target' })
      ).rejects.toThrow('Cannot add a note as its own source');
      await expect(
        adapter.addSource({ remId: 'source_target', sourceRemId: 'missing_source_pdf' })
      ).rejects.toThrow('Source note not found: missing_source_pdf');
    });
  });

  describe('queryCards', () => {
    function addCardRem(
      id: string,
      title: string,
      cards: unknown[],
      options: { backText?: string[] } = {}
    ): MockRem {
      const rem = plugin.addTestRem(id, title);
      rem.setCardsMock(cards);
      if (options.backText) rem.backText = options.backText;
      return rem;
    }

    it('should return card progress, study states, and marks under a root Rem', async () => {
      const root = plugin.addTestRem('query_root', 'Root');
      const reviewed = addCardRem(
        'query_card_reviewed',
        'Reviewed Q',
        [
          {
            _id: 'card_r1',
            remId: 'query_card_reviewed',
            type: 'forward',
            createdAt: 100,
            nextRepetitionTime: 1000,
            repetitionHistory: [{ date: 900, score: 1, responseTime: 250 }],
          },
        ],
        { backText: ['Reviewed Answer'] }
      );
      reviewed.setIsCardItem(true);
      await reviewed.addPowerup('x');
      const fresh = addCardRem('query_card_new', 'New Q', [
        {
          _id: 'card_n1',
          remId: 'query_card_new',
          type: 'backward',
          createdAt: 500,
          nextRepetitionTime: 500,
        },
      ]);
      const unknown = addCardRem('query_card_unknown', 'Unknown Q', [
        {
          _id: 'card_u1',
          remId: 'query_card_unknown',
          type: { clozeId: 'cloze_1' },
          createdAt: 300,
          lastRepetitionTime: 450,
        },
      ]);
      const plain = plugin.addTestRem('query_card_plain', 'Plain note');
      for (const child of [reviewed, fresh, unknown, plain]) {
        await child.setParent(root);
      }
      reviewed.setTagRemsMock([new MockRem('legacy_tag_rem', 'Readings')]);

      const result = await adapter.queryCards({
        rootRemId: 'query_root',
        fields: ['remId', 'title', 'headline', 'study', 'cards', 'marks', 'tags', 'back'],
      });

      expect(result.totalResults).toBe(5);
      expect(result.scanned).toBe(5);
      expect(result.hasMore).toBe(false);
      const byId = new Map(result.results.map((item) => [item.remId, item]));

      expect(byId.get('query_card_reviewed')).toMatchObject({
        study: 'reviewed',
        back: 'Reviewed Answer',
        cards: [
          {
            cardId: 'card_r1',
            type: 'forward',
            reviewed: true,
            repetitions: 1,
            historyIncomplete: false,
          },
        ],
        marks: { isCardItem: true, extraCardDetail: true, legacyExtraCardDetail: false },
        tags: [{ tagRemId: 'legacy_tag_rem', name: 'Readings' }],
      });
      expect(byId.get('query_card_new')).toMatchObject({
        study: 'new',
        cards: [{ cardId: 'card_n1', type: 'backward', reviewed: false, repetitions: null }],
      });
      expect(byId.get('query_card_unknown')).toMatchObject({
        study: 'unknown',
        cards: [
          {
            cardId: 'card_u1',
            type: 'cloze:cloze_1',
            reviewed: null,
            historyIncomplete: true,
          },
        ],
      });
      expect(byId.get('query_card_plain')).not.toHaveProperty('study');
      expect(byId.get('query_card_plain')?.cards).toEqual([]);
      expect(byId.get('query_root')).toMatchObject({ title: 'Root', cards: [] });
    });

    it('should filter by study state, mark (real vs legacy Extra), contains, and fields', async () => {
      const root = plugin.addTestRem('query_filter_root', 'Filter Root');
      const extra = plugin.addTestRem('query_filter_extra', 'Extra detail');
      await extra.addPowerup('x');
      const legacy = plugin.addTestRem('query_filter_legacy', 'Legacy detail');
      legacy.setTagRemsMock([new MockRem('legacy_extra_tag', 'Extra Card Detail')]);
      const noCard = plugin.addTestRem('query_filter_plain', 'Plain');
      for (const child of [extra, legacy, noCard]) await child.setParent(root);

      const extraOnly = await adapter.queryCards({
        rootRemId: root._id,
        mark: 'extra',
        fields: ['remId', 'marks'],
      });
      expect(extraOnly.results.map((item) => item.remId)).toEqual(['query_filter_extra']);
      expect(extraOnly.results[0]).not.toHaveProperty('title');
      expect(extraOnly.results[0]?.marks?.extraCardDetail).toBe(true);

      const legacyOnly = await adapter.queryCards({
        rootRemId: root._id,
        mark: 'legacy',
        fields: ['remId'],
      });
      expect(legacyOnly.results.map((item) => item.remId)).toEqual(['query_filter_legacy']);

      const contains = await adapter.queryCards({
        rootRemId: root._id,
        contains: 'DETAIL',
        fields: ['remId', 'title'],
      });
      expect(contains.results.map((item) => item.remId)).toEqual([
        'query_filter_extra',
        'query_filter_legacy',
      ]);
    });

    it('should query directly tagged Rems by tagRemId and expose history when requested', async () => {
      const tag = plugin.addTestRem('query_tag_rem', 'My Tag');
      const tagged = addCardRem('query_tagged_card', 'Tagged Q', [
        {
          _id: 'card_h1',
          remId: 'query_tagged_card',
          type: 'forward',
          createdAt: 10,
          repetitionHistory: [
            { date: 100, score: 1, scheduled: 90, isCram: false },
            { date: 120, score: 2 },
          ],
        },
      ]);
      tag.setTaggedRemsMock([tagged]);

      const result = await adapter.queryCards({
        tagRemId: 'query_tag_rem',
        fields: ['remId', 'history'],
      });

      expect(result.results).toEqual([
        {
          remId: 'query_tagged_card',
          history: [
            {
              cardId: 'card_h1',
              repetitionHistory: [
                { date: 100, score: 1, scheduled: 90, isCram: false },
                { date: 120, score: 2 },
              ],
            },
          ],
        },
      ]);
    });

    it('should page results with cursor snapshots and reject mixed cursor parameters', async () => {
      const root = plugin.addTestRem('query_page_root', 'Page Root');
      for (const suffix of ['a', 'b', 'c']) {
        const rem = plugin.addTestRem(`query_page_${suffix}`, `Page ${suffix}`);
        rem.setCardsMock([
          { _id: `card_page_${suffix}`, remId: `query_page_${suffix}`, type: 'forward' },
        ]);
        await rem.setParent(root);
      }

      const first = await adapter.queryCards({
        rootRemId: 'query_page_root',
        fields: ['remId'],
        limit: 2,
      });
      expect(first.results.map((item) => item.remId)).toEqual(['query_page_root', 'query_page_a']);
      expect(first.hasMore).toBe(true);
      expect(first.nextCursor).toBeTruthy();
      expect(first.totalResults).toBe(4);

      const second = await adapter.queryCards({ cursor: first.nextCursor, limit: 2 });
      expect(second.results.map((item) => item.remId)).toEqual(['query_page_b', 'query_page_c']);
      expect(second.hasMore).toBe(false);
      expect(second.nextCursor).toBeUndefined();
      expect(second.totalResults).toBe(4);

      await expect(
        adapter.queryCards({ cursor: first.nextCursor, limit: 2, rootRemId: 'query_page_root' })
      ).rejects.toThrow('When cursor is provided, pass only cursor and optional limit');
      await expect(adapter.queryCards({ cursor: 'bad_cursor' })).rejects.toThrow(
        'Invalid query_cards cursor'
      );
    });

    it('should validate query parameters and missing roots or tags', async () => {
      plugin.addTestRem('query_validation_root', 'Root');

      await expect(adapter.queryCards({})).rejects.toThrow(
        'query_cards requires exactly one of rootRemId or tagRemId'
      );
      await expect(
        adapter.queryCards({ rootRemId: 'query_validation_root', tagRemId: 'some_tag' })
      ).rejects.toThrow('query_cards requires exactly one of rootRemId or tagRemId');
      await expect(adapter.queryCards({ rootRemId: 'missing_query_root' })).rejects.toThrow(
        'Note not found: missing_query_root'
      );
      await expect(adapter.queryCards({ tagRemId: 'missing_query_tag' })).rejects.toThrow(
        'Tag not found: missing_query_tag'
      );
      await expect(
        adapter.queryCards({ rootRemId: 'query_validation_root', scope: 'bad' as never })
      ).rejects.toThrow('scope must be one of tree, children, self');
      await expect(
        adapter.queryCards({ rootRemId: 'query_validation_root', study: 'bad' as never })
      ).rejects.toThrow('study must be one of reviewed, new, mixed, unknown');
      await expect(
        adapter.queryCards({ rootRemId: 'query_validation_root', mark: 'bad' as never })
      ).rejects.toThrow('mark must be one of');
      await expect(
        adapter.queryCards({ rootRemId: 'query_validation_root', fields: ['bogus' as never] })
      ).rejects.toThrow('Unsupported field: bogus');
    });
  });

  describe('read hardening', () => {
    it('should reject inconsistent child snapshots with a retryable message', async () => {
      const parent = plugin.addTestRem('consistent_parent', 'Parent');
      const child = plugin.addTestRem('consistent_child', 'Child');
      await child.setParent(parent);

      (child as unknown as { parent: unknown }).parent = 'some_other_parent';
      await expect(adapter.listChildren({ parentRemId: 'consistent_parent' })).rejects.toThrow(
        'Inconsistent child list from SDK (child parent mismatch)'
      );

      (child as unknown as { parent: unknown }).parent = parent;
      (parent as unknown as { getChildrenRem: () => Promise<MockRem[]> }).getChildrenRem =
        async () => [child, child];
      await expect(adapter.listChildren({ parentRemId: 'consistent_parent' })).rejects.toThrow(
        'Inconsistent child list from SDK (duplicate or missing Rem ID)'
      );
    });

    it('should byte-cap query_cards pages while preserving cursor paging', async () => {
      const root = plugin.addTestRem('byte_cap_root', 'Root');
      const bigHistory = Array.from({ length: 800 }, (_, index) => ({
        date: index,
        score: 1,
        responseTime: 200,
        scheduled: index,
        isCram: false,
      }));
      for (const suffix of ['a', 'b']) {
        const rem = plugin.addTestRem(`byte_cap_${suffix}`, `Big ${suffix}`);
        rem.setCardsMock([
          {
            _id: `card_byte_cap_${suffix}`,
            remId: `byte_cap_${suffix}`,
            type: 'forward',
            repetitionHistory: bigHistory,
          },
        ]);
        await rem.setParent(root);
      }

      const seen: string[] = [];
      let cursor: string | undefined;
      let pages = 0;
      do {
        const page = await adapter.queryCards(
          cursor
            ? { cursor, limit: 50 }
            : { rootRemId: 'byte_cap_root', fields: ['remId', 'history'], limit: 50 }
        );
        pages += 1;
        expect(page.totalResults).toBe(3);
        expect(page.results.length).toBeLessThanOrEqual(1);
        seen.push(...page.results.map((item) => item.remId));
        cursor = page.nextCursor;
      } while (cursor);

      expect(pages).toBe(3);
      expect(seen).toEqual(['byte_cap_root', 'byte_cap_a', 'byte_cap_b']);
    });

    it('should not expose internal _sourceIndex fields in list_children rows', async () => {
      const parent = plugin.addTestRem('list_index_parent', 'Parent');
      const child = plugin.addTestRem('list_index_child', 'Child');
      await child.setParent(parent);

      const result = await adapter.listChildren({ parentRemId: 'list_index_parent' });

      expect(result.children[0]).not.toHaveProperty('_sourceIndex');
      expect(result.children[0]?.title).toBe('Child');
    });

    it('should not expose internal _sourceIndex fields in search or search_by_tag results', async () => {
      const tag = plugin.addTestRem('no_src_idx_tag', 'Tag');
      const note = plugin.addTestRem('no_src_idx_note', 'UniqueSourceIndexNote');
      await note.addTag(tag._id);
      tag.setTaggedRemsMock([note]);

      const searchResult = await adapter.search({ query: 'UniqueSourceIndexNote' });
      expect(searchResult.results[0]).not.toHaveProperty('_sourceIndex');

      const tagResult = await adapter.searchByTag({ tagRemId: tag._id, resultMode: 'tagged' });
      expect(tagResult.results[0]).not.toHaveProperty('_sourceIndex');
    });

    it('should keep structured read order under bounded-concurrency child reads', async () => {
      const root = plugin.addTestRem('concurrency_root', 'Root');
      const expected: string[] = [];
      for (let index = 0; index < 12; index++) {
        const child = plugin.addTestRem(`concurrency_child_${index}`, `Child ${index}`);
        await child.setParent(root);
        expected.push(child._id);
      }

      const result = await adapter.readNote({
        remId: 'concurrency_root',
        contentMode: 'structured',
        depth: 1,
        childLimit: 50,
      });

      expect((result.contentStructured ?? []).map((node) => node.remId)).toEqual(expected);
    });
  });

  describe('Rich text extraction', () => {
    it('should resolve Rem references via SDK lookup', async () => {
      plugin.addTestRem('ref_target', 'Referenced Note');
      const testRem = plugin.addTestRem('ref_test', '');
      testRem.text = ['Before ', { i: 'q', _id: 'ref_target' }, ' after'] as unknown as string[];

      const result = await adapter.readNote({ remId: 'ref_test' });
      expect(result.title).toBe('Before [[Referenced Note]] after');
      expect(result.inlineRefs).toEqual([
        {
          text: 'Referenced Note',
          targetRemId: 'ref_target',
          kind: 'rem',
        },
      ]);
    });

    it('should handle deleted Rem references with textOfDeletedRem', async () => {
      const testRem = plugin.addTestRem('deleted_ref_test', '');
      testRem.text = [
        { i: 'q', _id: 'nonexistent_ref', textOfDeletedRem: ['Old Name'] },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'deleted_ref_test' });
      expect(result.title).toBe('Old Name');
    });

    it('should handle deleted Rem references without textOfDeletedRem', async () => {
      const testRem = plugin.addTestRem('deleted_ref_no_text', '');
      testRem.text = [{ i: 'q', _id: 'nonexistent_ref' }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'deleted_ref_no_text' });
      expect(result.title).toBe('[deleted reference]');
    });

    it('should guard against circular references', async () => {
      // Create two Rems that reference each other
      const remA = plugin.addTestRem('circ_a', '');
      const remB = plugin.addTestRem('circ_b', '');
      remA.text = ['A refs ', { i: 'q', _id: 'circ_b' }] as unknown as string[];
      remB.text = ['B refs ', { i: 'q', _id: 'circ_a' }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'circ_a' });
      expect(result.title).toContain('A refs');
      expect(result.title).toContain('B refs');
      expect(result.title).toContain('[circular reference]');
    });

    it('should not mark repeated sibling references as circular', async () => {
      const shared = plugin.addTestRem('shared_ref', 'Shared');
      const testRem = plugin.addTestRem('repeat_ref_test', '');
      testRem.text = [
        'one ',
        { i: 'q', _id: shared._id },
        ' two ',
        { i: 'q', _id: shared._id },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'repeat_ref_test' });
      expect(result.title).toBe('one [[Shared]] two [[Shared]]');
      expect(result.inlineRefs).toEqual([
        { text: 'Shared', targetRemId: 'shared_ref', kind: 'rem' },
        { text: 'Shared', targetRemId: 'shared_ref', kind: 'rem' },
      ]);
      expect(result.title).not.toContain('[circular reference]');
    });

    it('should resolve global names via SDK lookup', async () => {
      plugin.addTestRem('global_target', 'Global Concept');
      const testRem = plugin.addTestRem('global_test', '');
      testRem.text = [{ i: 'g', _id: 'global_target' }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'global_test' });
      expect(result.title).toBe('Global Concept');
    });

    it('should handle null global name _id gracefully', async () => {
      const testRem = plugin.addTestRem('global_null_test', '');
      testRem.text = ['text ', { i: 'g', _id: null }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'global_null_test' });
      expect(result.title).toBe('text ');
    });

    it('should apply bold markdown formatting', async () => {
      const testRem = plugin.addTestRem('bold_test', '');
      testRem.text = [{ i: 'm', text: 'bold', b: true }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'bold_test' });
      expect(result.title).toBe('**bold**');
    });

    it('should apply italic markdown formatting', async () => {
      const testRem = plugin.addTestRem('italic_test', '');
      testRem.text = [{ i: 'm', text: 'italic', l: true }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'italic_test' });
      expect(result.title).toBe('*italic*');
    });

    it('should apply code markdown formatting', async () => {
      const testRem = plugin.addTestRem('code_test', '');
      testRem.text = [{ i: 'm', text: 'code', code: true }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'code_test' });
      expect(result.title).toBe('`code`');
    });

    it('should nest bold+italic formatting', async () => {
      const testRem = plugin.addTestRem('bold_italic_test', '');
      testRem.text = [{ i: 'm', text: 'both', b: true, l: true }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'bold_italic_test' });
      expect(result.title).toBe('***both***');
    });

    it('should render external URL links as markdown links', async () => {
      const testRem = plugin.addTestRem('url_test', '');
      testRem.text = [
        { i: 'm', text: 'Click here', url: 'https://example.com' },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'url_test' });
      expect(result.title).toBe('[Click here](https://example.com)');
    });

    it('should render bold external URL links correctly', async () => {
      const testRem = plugin.addTestRem('bold_url_test', '');
      testRem.text = [
        { i: 'm', text: 'Link', b: true, url: 'https://example.com' },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'bold_url_test' });
      expect(result.title).toBe('[**Link**](https://example.com)');
    });

    it('should use inline link text as-is (qId) and expose targetRemId in inlineRefs', async () => {
      const testRem = plugin.addTestRem('inline_link_test', '');
      testRem.text = [{ i: 'm', text: 'Display Text', qId: 'some_rem_id' }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'inline_link_test' });
      expect(result.title).toBe('Display Text');
      expect(result.inlineRefs).toEqual([
        { text: 'Display Text', targetRemId: 'some_rem_id', kind: 'rem' },
      ]);
    });

    it('should render image with title', async () => {
      const testRem = plugin.addTestRem('img_title_test', '');
      testRem.text = [
        { i: 'i', url: 'https://example.com/img.png', title: 'My Image' },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'img_title_test' });
      expect(result.title).toBe('My Image');
    });

    it('should render image without title as [image]', async () => {
      const testRem = plugin.addTestRem('img_no_title_test', '');
      testRem.text = [{ i: 'i', url: 'https://example.com/img.png' }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'img_no_title_test' });
      expect(result.title).toBe('[image]');
    });

    it('should render audio as [audio]', async () => {
      const testRem = plugin.addTestRem('audio_test', '');
      testRem.text = [{ i: 'a', url: 'https://example.com/audio.mp3' }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'audio_test' });
      expect(result.title).toBe('[audio]');
    });

    it('should render drawing as [drawing]', async () => {
      const testRem = plugin.addTestRem('drawing_test', '');
      testRem.text = [{ i: 'r' }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'drawing_test' });
      expect(result.title).toBe('[drawing]');
    });

    it('should render LaTeX text with $ delimiters preserved', async () => {
      const testRem = plugin.addTestRem('latex_test', '');
      testRem.text = [{ i: 'x', text: 'E=mc^2' }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'latex_test' });
      expect(result.title).toBe('$E=mc^2$');
    });

    it('should render block LaTeX text with $$ delimiters', async () => {
      const testRem = plugin.addTestRem('latex_block_test', '');
      testRem.text = [{ i: 'x', text: 'E=mc^2', block: true }] as unknown as string[];

      const result = await adapter.readNote({ remId: 'latex_block_test' });
      expect(result.title).toBe('$$E=mc^2$$');
    });

    it('should not leak card hint elements into rendered title text', async () => {
      const testRem = plugin.addTestRem('hint_leak_test', '');
      testRem.backText = undefined;
      testRem.text = [
        'Question',
        { i: 's' },
        { i: 'm', text: 'the hint', 'card-hint-back': true },
        'Answer',
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'hint_leak_test' });
      expect(result.title).toBe('Question');
      expect(result.headline).toBe('Question >> Answer');
    });

    it('should render underline, highlight, and super/subscript annotations', async () => {
      const testRem = plugin.addTestRem('format_annotations_test', '');
      testRem.text = [
        { i: 'm', text: 'underlined', u: true },
        ' ',
        { i: 'm', text: 'highlighted', h: 3 },
        ' ',
        { i: 'm', text: 'sup', sup: true },
        { i: 'm', text: 'sub', sub: true },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'format_annotations_test' });
      expect(result.title).toBe('<u>underlined</u> ==highlighted== <sup>sup</sup><sub>sub</sub>');
    });

    it('should render annotation text', async () => {
      const testRem = plugin.addTestRem('annotation_test', '');
      testRem.text = [
        { i: 'n', text: 'highlighted text', url: 'https://source.com' },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'annotation_test' });
      expect(result.title).toBe('highlighted text');
    });

    it('should split at card delimiter and skip plugin elements', async () => {
      const testRem = plugin.addTestRem('skip_test', '');
      testRem.text = [
        'before',
        { i: 's' },
        { i: 'p', url: 'plugin://test' },
        'after',
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'skip_test' });
      expect(result.title).toBe('before');
      expect(result.headline).toBe('before >> after');
    });

    it('should reveal cloze content as plain text', async () => {
      const testRem = plugin.addTestRem('cloze_test', '');
      testRem.text = [
        'The answer is ',
        { i: 'm', text: '42', cId: 'cloze_1' },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'cloze_test' });
      expect(result.title).toBe('The answer is 42');
    });

    it('should not leak cloze hint annotation elements into rendered text', async () => {
      const testRem = plugin.addTestRem('cloze_hint_render_test', '');
      testRem.text = [
        'The capital is ',
        { i: 'm', text: 'Paris', cId: 'cloze_1' },
        { i: 'm', text: 'city name', 'cloze-hint': true },
      ] as unknown as string[];

      const result = await adapter.readNote({ remId: 'cloze_hint_render_test', view: 'full' });
      expect(result.title).toBe('The capital is Paris');
      expect(result.headline).toBe('The capital is Paris');
      expect(result.rawText).toEqual(testRem.text);
    });

    it('should expose card hints and raw rich text only in full view', async () => {
      const testRem = plugin.addTestRem('hint_full_test', '');
      testRem.text = [
        'Question',
        { i: 'm', text: 'back hint', 'card-hint-front': true },
      ] as unknown as string[];
      testRem.backText = [
        { i: 'm', text: 'front hint', 'card-hint-back': true },
        'Answer',
      ] as unknown as string[];

      const standard = await adapter.readNote({ remId: 'hint_full_test' });
      expect(standard.frontCardHint).toBeUndefined();
      expect(standard.backCardHint).toBeUndefined();
      expect(standard.rawText).toBeUndefined();
      expect(standard.features).toBeUndefined();
      // Hints never leak into rendered text at any view.
      expect(standard.title).toBe('Question');
      expect(standard.headline).toBe('Question >> Answer');

      const full = await adapter.readNote({ remId: 'hint_full_test', view: 'full' });
      expect(full.frontCardHint).toBe('front hint');
      expect(full.backCardHint).toBe('back hint');
      expect(full.rawText).toEqual(testRem.text);
      expect(full.rawBackText).toEqual(testRem.backText);
      expect(full.features).toEqual({
        isExtraCardDetail: false,
        isQuote: false,
        isListItem: false,
        multipleChoice: false,
        isCardItem: false,
      });
    });

    it('should read the front hint from the inline answer portion of a >> card', async () => {
      const testRem = plugin.addTestRem('hint_inline_test', '');
      testRem.text = [
        'Question',
        { i: 's' },
        { i: 'm', text: 'inline hint', 'card-hint-back': true },
        'Answer',
      ] as unknown as string[];

      const full = await adapter.readNote({ remId: 'hint_inline_test', view: 'full' });
      expect(full.frontCardHint).toBe('inline hint');
      expect(full.headline).toBe('Question >> Answer');
    });
  });

  describe('Rem metadata fields', () => {
    it('should include remType for default text Rem', async () => {
      plugin.addTestRem('text_type', 'Plain text');

      const result = await adapter.readNote({ remId: 'text_type' });
      expect(result.remType).toBe('text');
    });

    it('should classify concept Rem', async () => {
      const rem = plugin.addTestRem('concept_type', 'A Concept');
      rem.type = RemType.CONCEPT;

      const result = await adapter.readNote({ remId: 'concept_type' });
      expect(result.remType).toBe('concept');
    });

    it('should classify descriptor Rem', async () => {
      const rem = plugin.addTestRem('descriptor_type', 'A Descriptor');
      rem.type = RemType.DESCRIPTOR;

      const result = await adapter.readNote({ remId: 'descriptor_type' });
      expect(result.remType).toBe('descriptor');
    });

    it('should classify portal Rem', async () => {
      const rem = plugin.addTestRem('portal_type', 'A Portal');
      rem.type = RemType.PORTAL;

      const result = await adapter.readNote({ remId: 'portal_type' });
      expect(result.remType).toBe('portal');
    });

    it('should classify document Rem', async () => {
      const rem = plugin.addTestRem('doc_type', 'A Document');
      rem.setIsDocumentMock(true);

      const result = await adapter.readNote({ remId: 'doc_type' });
      expect(result.remType).toBe('document');
    });

    it('should prioritize document status over concept type', async () => {
      const rem = plugin.addTestRem('doc_concept_type', 'A Document Concept');
      rem.type = RemType.CONCEPT;
      rem.setIsDocumentMock(true);

      const result = await adapter.readNote({ remId: 'doc_concept_type' });
      expect(result.remType).toBe('document');
    });

    it('should classify daily document Rem', async () => {
      const rem = plugin.addTestRem('daily_type', 'Feb 21, 2026');
      rem.addPowerupMock(BuiltInPowerupCodes.DailyDocument);

      const result = await adapter.readNote({ remId: 'daily_type' });
      expect(result.remType).toBe('dailyDocument');
    });

    it('should prioritize dailyDocument over concept type', async () => {
      const rem = plugin.addTestRem('daily_concept', 'Daily Concept');
      rem.type = RemType.CONCEPT;
      rem.addPowerupMock(BuiltInPowerupCodes.DailyDocument);

      const result = await adapter.readNote({ remId: 'daily_concept' });
      expect(result.remType).toBe('dailyDocument');
    });

    it('should include backText in headline', async () => {
      const rem = plugin.addTestRem('detail_test', 'Front text');
      rem.backText = ['Back text explanation'];
      rem.setPracticeDirectionMock('forward');

      const result = await adapter.readNote({ remId: 'detail_test' });
      expect(result.title).toBe('Front text');
      expect(result.headline).toBe('Front text >> Back text explanation');
    });

    it('should build headline from delimiter fallback when backText is unavailable', async () => {
      const rem = plugin.addTestRem('delimiter_detail_test', '');
      rem.text = ['Front text', { i: 's' }, 'Fallback detail'] as unknown as string[];

      const result = await adapter.readNote({ remId: 'delimiter_detail_test' });
      expect(result.title).toBe('Front text');
      expect(result.headline).toBe('Front text >> Fallback detail');
    });

    it('should prefer backText over delimiter right side for headline', async () => {
      const rem = plugin.addTestRem('prefer_back_text_test', '');
      rem.text = ['Front text', { i: 's' }, 'inline detail'] as unknown as string[];
      rem.backText = ['canonical back detail'];

      const result = await adapter.readNote({ remId: 'prefer_back_text_test' });
      expect(result.title).toBe('Front text');
      expect(result.headline).toBe('Front text >> canonical back detail');
    });

    it('should omit detail field from read output', async () => {
      plugin.addTestRem('no_detail_test', 'No back text');

      const result = await adapter.readNote({ remId: 'no_detail_test' });
      expect(result).not.toHaveProperty('detail');
    });

    it('should map forward card direction', async () => {
      const rem = plugin.addTestRem('forward_card', 'Front');
      rem.backText = ['Back'];
      rem.setPracticeDirectionMock('forward');

      const result = await adapter.readNote({ remId: 'forward_card' });
      expect(result.cardDirection).toBe('forward');
    });

    it('should map backward to reverse card direction', async () => {
      const rem = plugin.addTestRem('backward_card', 'Front');
      rem.backText = ['Back'];
      rem.setPracticeDirectionMock('backward');

      const result = await adapter.readNote({ remId: 'backward_card' });
      expect(result.cardDirection).toBe('reverse');
    });

    it('should map both to bidirectional card direction', async () => {
      const rem = plugin.addTestRem('both_card', 'Front');
      rem.backText = ['Back'];
      rem.setPracticeDirectionMock('both');

      const result = await adapter.readNote({ remId: 'both_card' });
      expect(result.cardDirection).toBe('bidirectional');
    });

    it('should omit cardDirection when practice direction is none', async () => {
      const rem = plugin.addTestRem('none_card', 'Front');
      rem.backText = ['Back'];
      rem.setPracticeDirectionMock('none');

      const result = await adapter.readNote({ remId: 'none_card' });
      expect(result.cardDirection).toBeUndefined();
    });

    it('should omit cardDirection when no backText', async () => {
      plugin.addTestRem('no_back_card', 'No flashcard');

      const result = await adapter.readNote({ remId: 'no_back_card' });
      expect(result.cardDirection).toBeUndefined();
    });

    it('should include metadata in search results', async () => {
      const rem = plugin.addTestRem('search_meta', 'Concept Rem');
      rem.type = RemType.CONCEPT;
      rem.backText = ['explanation text'];
      rem.setPracticeDirectionMock('forward');

      const result = await adapter.search({ query: 'concept', limit: 10 });
      const item = result.results.find((r) => r.remId === 'search_meta');

      expect(item).toBeDefined();
      expect(item!.title).toBe('Concept Rem');
      expect(item!.headline).toBe('Concept Rem :: explanation text');
      expect(item).not.toHaveProperty('detail');
      expect(item!.remType).toBe('concept');
      expect(item!.cardDirection).toBe('forward');
    });

    it('should build search headline from delimiter fallback', async () => {
      const rem = plugin.addTestRem('search_delim_detail', '');
      rem.text = ['Concept Head', { i: 's' }, 'descriptor detail'] as unknown as string[];

      const result = await adapter.search({ query: 'concept', limit: 10 });
      const item = result.results.find((r) => r.remId === 'search_delim_detail');

      expect(item).toBeDefined();
      expect(item!.title).toBe('Concept Head');
      expect(item!.headline).toBe('Concept Head >> descriptor detail');
      expect(item).not.toHaveProperty('detail');
    });
  });

  describe('Tag management', () => {
    it('should apply exact tag Rem IDs without creating tag Rems', async () => {
      const result = await adapter.createNote({
        title: 'Exact tag test',
        tagRemIds: ['brand-new-tag-rem-id'],
      });
      const testRem = await plugin.rem.findOne(result.remIds[0]);

      expect(testRem!.getTags()).toEqual(['brand-new-tag-rem-id']);
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
      expect(plugin.rem.createRem).not.toHaveBeenCalled();
    });

    it('should apply existing tag Rem IDs directly', async () => {
      const result = await adapter.createNote({
        title: 'Reuse tag ID test',
        tagRemIds: ['existing_tag'],
      });
      const testRem = await plugin.rem.findOne(result.remIds[0]);

      expect(testRem!.getTags()).toContain('existing_tag');
      expect(plugin.rem.findByName).not.toHaveBeenCalled();
    });

    it('should not duplicate tags', async () => {
      const testRem = plugin.addTestRem('dup_tag_test', 'Note');
      const tag = plugin.addTestRem('dup_tag', 'Tag', 'Tag');

      await testRem.addTag(tag._id);
      await testRem.addTag(tag._id);

      expect(testRem.getTags().filter((id) => id === tag._id)).toHaveLength(1);
    });
  });

  describe('readTable', () => {
    it('should lookup table by ID', async () => {
      // Create a table rem with property children
      const tableRem = plugin.addTestRem('table-1', 'Test Table');
      const prop1 = new MockRem('prop-1', 'Status');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('text');
      await prop1.setParent(tableRem);

      // Set up tagged rems (rows)
      const row1 = new MockRem('row-1', 'Task 1');
      row1.setTagPropertyValueMock('prop-1', ['In Progress']);
      const row2 = new MockRem('row-2', 'Task 2');
      row2.setTagPropertyValueMock('prop-1', ['Done']);
      tableRem.setTaggedRemsMock([row1, row2]);

      const result = await adapter.readTable({ tableRemId: 'table-1' });

      expect(result.tableId).toBe('table-1');
      expect(result.tableName).toBe('Test Table');
      expect(result.columns).toHaveLength(1);
      expect(result.columns[0].propertyId).toBe('prop-1');
      expect(result.columns[0].name).toBe('Status');
      expect(result.columns[0].type).toBe('text');
      expect(result.rows).toHaveLength(2);
      expect(result.rows[0].remId).toBe('row-1');
      expect(result.rows[0].name).toBe('Task 1');
      expect(result.rows[0].values).toEqual({ 'prop-1': 'In Progress' });
      expect(result.totalRows).toBe(2);
      expect(result.rowsReturned).toBe(2);
    });

    it('should lookup table by name', async () => {
      // Create a table rem discoverable via search/title matching
      const tableRem = plugin.addTestRem('table-projects', 'Projects', 'Projects');
      const prop1 = new MockRem('proj-prop-1', 'Status');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('select');
      await prop1.setParent(tableRem);

      const row1 = new MockRem('proj-row-1', 'Project Alpha');
      row1.setTagPropertyValueMock('proj-prop-1', ['Active']);
      tableRem.setTaggedRemsMock([row1]);

      const result = await adapter.readTable({ tableTitle: 'Projects' });

      expect(result.tableId).toBe('table-projects');
      expect(result.tableName).toBe('Projects');
      expect(result.columns).toHaveLength(1);
      expect(result.rows).toHaveLength(1);
    });

    it('should prefer same-title child table over wrapper rem', async () => {
      const wrapperRem = plugin.addTestRem('projects-wrapper', 'Projects');
      wrapperRem.setIsTableMock(true);

      const tableRem = plugin.addTestRem('projects-table', 'Projects');
      await tableRem.setParent(wrapperRem);

      const prop1 = new MockRem('projects-prop-1', 'Status');
      prop1.setIsPropertyMock(true);
      await prop1.setParent(tableRem);

      const row1 = new MockRem('projects-row-1', 'Project Alpha');
      row1.setTagPropertyValueMock('projects-prop-1', ['Active']);
      tableRem.setTaggedRemsMock([row1]);

      const result = await adapter.readTable({ tableTitle: 'Projects' });

      expect(result.tableId).toBe('projects-table');
      expect(result.tableName).toBe('Projects');
      expect(result.columns).toHaveLength(1);
      expect(result.rows).toHaveLength(1);
    });

    it('should throw error when multiple exact-title tables match', async () => {
      const tableA = plugin.addTestRem('table-projects-a', 'Projects A');
      await tableA.setText(['Projects']);
      const propA = new MockRem('proj-prop-a', 'Status');
      propA.setIsPropertyMock(true);
      await propA.setParent(tableA);

      const tableB = plugin.addTestRem('table-projects-b', 'Projects B');
      await tableB.setText(['Projects']);
      const propB = new MockRem('proj-prop-b', 'Status');
      propB.setIsPropertyMock(true);
      await propB.setParent(tableB);

      await expect(adapter.readTable({ tableTitle: 'Projects' })).rejects.toThrow(
        "Multiple tables found with exact title: 'Projects'"
      );
    });

    it('should throw error when exact title match is not a table', async () => {
      plugin.addTestRem('projects-note', 'Projects', 'Projects');

      await expect(adapter.readTable({ tableTitle: 'Projects' })).rejects.toThrow(
        "Rem found for 'Projects' is not a table"
      );
    });

    it('should throw error when table not found', async () => {
      await expect(adapter.readTable({ tableTitle: 'nonexistent' })).rejects.toThrow(
        "Table not found: 'nonexistent'"
      );
    });

    it('should require exactly one table identifier', async () => {
      await expect(adapter.readTable({})).rejects.toThrow(
        'Provide exactly one of tableRemId or tableTitle'
      );
      await expect(
        adapter.readTable({ tableRemId: 'table-1', tableTitle: 'Projects' })
      ).rejects.toThrow('Provide exactly one of tableRemId or tableTitle');
    });

    it('should throw error when rem has no properties', async () => {
      // Create a rem that is not a table (no property children)
      const _nonTableRem = plugin.addTestRem('not-a-table', 'Just a Note');
      // No property children set

      await expect(adapter.readTable({ tableRemId: 'not-a-table' })).rejects.toThrow(
        "Rem 'not-a-table' has no properties — not a table"
      );
    });

    it('should extract only property children as columns', async () => {
      const tableRem = plugin.addTestRem('table-columns', 'Multi Column Table');

      // Create 2 property children and 1 non-property child
      const prop1 = new MockRem('mc-prop-1', 'Name');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('text');
      await prop1.setParent(tableRem);

      const prop2 = new MockRem('mc-prop-2', 'Priority');
      prop2.setIsPropertyMock(true);
      prop2.setPropertyTypeMock('select');
      await prop2.setParent(tableRem);

      const nonProp = new MockRem('mc-non-prop', 'Just a child');
      await nonProp.setParent(tableRem);

      tableRem.setTaggedRemsMock([]);

      const result = await adapter.readTable({ tableRemId: 'table-columns' });

      expect(result.columns).toHaveLength(2);
      expect(result.columns.map((c) => c.propertyId)).toContain('mc-prop-1');
      expect(result.columns.map((c) => c.propertyId)).toContain('mc-prop-2');
      expect(result.columns.map((c) => c.propertyId)).not.toContain('mc-non-prop');
    });

    it('should extract rows from tagged rems', async () => {
      const tableRem = plugin.addTestRem('table-rows', 'Row Test Table');
      const prop1 = new MockRem('row-prop-1', 'Task');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('text');
      await prop1.setParent(tableRem);

      const row1 = new MockRem('test-row-1', 'First Task');
      row1.setTagPropertyValueMock('row-prop-1', ['First Task Value']);
      const row2 = new MockRem('test-row-2', 'Second Task');
      row2.setTagPropertyValueMock('row-prop-1', ['Second Task Value']);
      tableRem.setTaggedRemsMock([row1, row2]);

      const result = await adapter.readTable({ tableRemId: 'table-rows' });

      expect(result.rows).toHaveLength(2);
      expect(result.rows[0].remId).toBe('test-row-1');
      expect(result.rows[0].name).toBe('First Task');
      expect(result.rows[0].values['row-prop-1']).toBe('First Task Value');
      expect(result.rows[1].remId).toBe('test-row-2');
      expect(result.rows[1].name).toBe('Second Task');
      expect(result.rows[1].values['row-prop-1']).toBe('Second Task Value');
    });

    it('should render rich text property values', async () => {
      const tableRem = plugin.addTestRem('table-rich', 'Rich Text Table');
      const prop1 = new MockRem('rich-prop-1', 'Description');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('text');
      await prop1.setParent(tableRem);

      const row1 = new MockRem('rich-row-1', 'Item');
      // Rich text with bold formatting: ["Hello ", {i: "m", text: "World", b: true}]
      row1.setTagPropertyValueMock('rich-prop-1', [
        'Hello ',
        { i: 'm', text: 'World', b: true } as RichTextElementInterface,
      ]);
      tableRem.setTaggedRemsMock([row1]);

      const result = await adapter.readTable({ tableRemId: 'table-rich' });

      // The value should contain the rendered text
      expect(result.rows[0].values['rich-prop-1']).toContain('Hello');
      expect(result.rows[0].values['rich-prop-1']).toContain('World');
    });

    it('should handle empty cell values', async () => {
      const tableRem = plugin.addTestRem('table-empty', 'Empty Cell Table');
      const prop1 = new MockRem('empty-prop-1', 'Status');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('text');
      await prop1.setParent(tableRem);

      // Row with no value for the property
      const row1 = new MockRem('empty-row-1', 'Task with no value');
      // Don't set any property value - should return empty string
      tableRem.setTaggedRemsMock([row1]);

      const result = await adapter.readTable({ tableRemId: 'table-empty' });

      expect(result.rows[0].values['empty-prop-1']).toBe('');
    });

    it('should respect limit and offset parameters', async () => {
      const tableRem = plugin.addTestRem('table-pagination', 'Pagination Table');
      const prop1 = new MockRem('page-prop-1', 'Item');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('text');
      await prop1.setParent(tableRem);

      // Create 10 tagged rems
      const rows: MockRem[] = [];
      for (let i = 0; i < 10; i++) {
        const row = new MockRem(`page-row-${i}`, `Item ${i}`);
        row.setTagPropertyValueMock('page-prop-1', [`Value ${i}`]);
        rows.push(row);
      }
      tableRem.setTaggedRemsMock(rows);

      const result = await adapter.readTable({
        tableRemId: 'table-pagination',
        limit: 3,
        offset: 2,
      });

      // Should return rows at indices 2, 3, 4
      expect(result.rows).toHaveLength(3);
      expect(result.rows[0].name).toBe('Item 2');
      expect(result.rows[1].name).toBe('Item 3');
      expect(result.rows[2].name).toBe('Item 4');
      expect(result.totalRows).toBe(10);
      expect(result.rowsReturned).toBe(3);
    });

    it('should return empty rows when offset exceeds total', async () => {
      const tableRem = plugin.addTestRem('table-offset', 'Offset Table');
      const prop1 = new MockRem('offset-prop-1', 'Item');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('text');
      await prop1.setParent(tableRem);

      const rows: MockRem[] = [];
      for (let i = 0; i < 10; i++) {
        const row = new MockRem(`offset-row-${i}`, `Item ${i}`);
        row.setTagPropertyValueMock('offset-prop-1', [`Value ${i}`]);
        rows.push(row);
      }
      tableRem.setTaggedRemsMock(rows);

      const result = await adapter.readTable({
        tableRemId: 'table-offset',
        limit: 5,
        offset: 15,
      });

      expect(result.rows).toHaveLength(0);
      expect(result.totalRows).toBe(10);
      expect(result.rowsReturned).toBe(0);
    });

    it('should filter columns and values by propertyFilter', async () => {
      const tableRem = plugin.addTestRem('table-filter', 'Filter Table');

      const propStatus = new MockRem('filter-prop-status', 'Status');
      propStatus.setIsPropertyMock(true);
      propStatus.setPropertyTypeMock('select');
      await propStatus.setParent(tableRem);

      const propDate = new MockRem('filter-prop-date', 'Date');
      propDate.setIsPropertyMock(true);
      propDate.setPropertyTypeMock('date');
      await propDate.setParent(tableRem);

      const propPriority = new MockRem('filter-prop-priority', 'Priority');
      propPriority.setIsPropertyMock(true);
      propPriority.setPropertyTypeMock('select');
      await propPriority.setParent(tableRem);

      const row1 = new MockRem('filter-row-1', 'Task 1');
      row1.setTagPropertyValueMock('filter-prop-status', ['Active']);
      row1.setTagPropertyValueMock('filter-prop-date', ['2024-01-15']);
      row1.setTagPropertyValueMock('filter-prop-priority', ['High']);
      tableRem.setTaggedRemsMock([row1]);

      const result = await adapter.readTable({
        tableRemId: 'table-filter',
        propertyFilter: ['Status'],
      });

      // Only Status column should be present
      expect(result.columns).toHaveLength(1);
      expect(result.columns[0].name).toBe('Status');
      expect(result.rows[0].values).toEqual({ 'filter-prop-status': 'Active' });
    });

    it('should handle unknown property in filter gracefully', async () => {
      const tableRem = plugin.addTestRem('table-unknown-filter', 'Unknown Filter Table');

      const prop1 = new MockRem('unk-prop-1', 'Status');
      prop1.setIsPropertyMock(true);
      prop1.setPropertyTypeMock('text');
      await prop1.setParent(tableRem);

      const row1 = new MockRem('unk-row-1', 'Task');
      row1.setTagPropertyValueMock('unk-prop-1', ['Active']);
      tableRem.setTaggedRemsMock([row1]);

      const result = await adapter.readTable({
        tableRemId: 'table-unknown-filter',
        propertyFilter: ['Nonexistent'],
      });

      // Should return empty columns and empty values
      expect(result.columns).toHaveLength(0);
      expect(result.rows[0].values).toEqual({});
    });

    it('should normalize implicit text property type (0) and undefined to text in readTable', async () => {
      const tableRem = plugin.addTestRem('table-implicit-text', 'Implicit Text Table');
      const propZero = new MockRem('imp-prop-zero', 'Label');
      propZero.setIsPropertyMock(true);
      propZero.setPropertyTypeMock(0 as unknown as string);
      await propZero.setParent(tableRem);

      const propUndef = new MockRem('imp-prop-undef', 'Notes');
      propUndef.setIsPropertyMock(true);
      propUndef.setPropertyTypeMock(undefined as unknown as string);
      await propUndef.setParent(tableRem);

      tableRem.setTaggedRemsMock([]);
      const result = await adapter.readTable({ tableRemId: 'table-implicit-text' });
      expect(result.columns).toEqual([
        { propertyId: 'imp-prop-zero', name: 'Label', type: 'text' },
        { propertyId: 'imp-prop-undef', name: 'Notes', type: 'text' },
      ]);
    });
  });

  describe('createMultipleChoice', () => {
    it('creates MC question with correct option first, card items, rationales, explanation, and reuses setRemFeatures', async () => {
      const parent = plugin.addTestRem('mcq_parent', 'MCQ Parent');
      const refTarget = plugin.addTestRem('mcq_ref_target', 'Mercury');
      const setFeaturesSpy = vi.spyOn(adapter, 'setRemFeatures');

      const result = await adapter.createMultipleChoice({
        question: 'Which planet is closest to [[id:mcq_ref_target]]?',
        options: [
          { text: 'Venus', rationale: 'Second planet from the Sun.' },
          { text: 'Mars' },
          { text: 'Earth', rationale: 'Third planet from the Sun.' },
        ],
        correctOption: 2,
        parentRemId: parent._id,
        explanation: 'Order from Sun: Mercury, Venus, Earth, Mars.',
        frontCardHint: 'Think rocky inner planets',
      });

      expect(result.correctOptionText).toBe('Earth');
      expect(result.correctOptionId).toBe(result.optionRemIds[0]);
      expect(result.optionRemIds).toHaveLength(3);
      expect(result.frontCardHint).toBe('Think rocky inner planets');
      expect(result.title).not.toContain('Think rocky inner planets');
      expect(result.title).toContain(refTarget._id === 'mcq_ref_target' ? 'Mercury' : '');

      const questionRem = await plugin.rem.findOne(result.questionRemId);
      expect(questionRem).toBeDefined();
      expect(await questionRem?.getParentRem()).toBe(parent);
      expect(await questionRem?.hasPowerup(BuiltInPowerupCodes.MultipleChoice)).toBe(true);
      expect(questionRem?.text[0]).toEqual({
        i: 'm',
        text: 'Think rocky inner planets',
        'card-hint-back': true,
      });

      const children = await questionRem!.getChildrenRem();
      expect(children).toHaveLength(4);
      expect(children[0]._id).toBe(result.correctOptionId);
      expect(children[0].text).toEqual(['Earth']);
      expect(children[1].text).toEqual(['Venus']);
      expect(children[2].text).toEqual(['Mars']);
      expect(children[3].text).toEqual(['Order from Sun: Mercury, Venus, Earth, Mars.']);
      expect(await children[3].hasPowerup(BuiltInPowerupCodes.ExtraCardDetail)).toBe(true);

      for (let i = 0; i < 3; i += 1) {
        expect(await children[i].isCardItem()).toBe(true);
      }

      const earthRationales = await children[0].getChildrenRem();
      expect(earthRationales).toHaveLength(1);
      expect(earthRationales[0].text).toEqual(['Third planet from the Sun.']);
      expect(await earthRationales[0].hasPowerup(BuiltInPowerupCodes.ExtraCardDetail)).toBe(true);

      const venusRationales = await children[1].getChildrenRem();
      expect(venusRationales).toHaveLength(1);
      expect(venusRationales[0].text).toEqual(['Second planet from the Sun.']);
      expect(await venusRationales[0].hasPowerup(BuiltInPowerupCodes.ExtraCardDetail)).toBe(true);

      const marsRationales = await children[2].getChildrenRem();
      expect(marsRationales).toHaveLength(0);

      expect(setFeaturesSpy).toHaveBeenCalledWith({
        remId: result.questionRemId,
        multipleChoice: true,
      });
      expect(setFeaturesSpy).toHaveBeenCalledWith({
        remId: children[0]._id,
        isCardItem: true,
      });
      expect(setFeaturesSpy).toHaveBeenCalledWith({
        remId: earthRationales[0]._id,
        isExtraCardDetail: true,
      });
      expect(setFeaturesSpy).toHaveBeenCalledWith({
        remId: children[3]._id,
        isExtraCardDetail: true,
      });
      setFeaturesSpy.mockRestore();
    });

    it('accepts exact option text for correctOption and reorders it to index 0', async () => {
      const result = await adapter.createMultipleChoice({
        question: 'Capital of France?',
        options: [{ text: 'Berlin' }, { text: 'Paris' }, { text: 'Rome' }],
        correctOption: 'Paris',
      });

      expect(result.correctOptionText).toBe('Paris');
      expect(result.correctOptionId).toBe(result.optionRemIds[0]);
      const questionRem = await plugin.rem.findOne(result.questionRemId);
      const children = await questionRem!.getChildrenRem();
      expect(children.map((c) => c.text[0])).toEqual(['Paris', 'Berlin', 'Rome']);
    });

    it('accepts numeric strings as 0-based indexes when no option text matches, while preferring exact text matches', async () => {
      const byNumericString = await adapter.createMultipleChoice({
        question: 'Pick second option',
        options: [{ text: 'Alpha' }, { text: 'Beta' }, { text: 'Gamma' }],
        correctOption: '1',
      });
      expect(byNumericString.correctOptionText).toBe('Beta');

      const exactWins = await adapter.createMultipleChoice({
        question: 'Which number is smallest?',
        options: [{ text: '1' }, { text: '2' }, { text: '3' }],
        correctOption: '1',
      });
      expect(exactWins.correctOptionText).toBe('1');

      await expect(
        adapter.createMultipleChoice({
          question: 'Out of range numeric string?',
          options: [{ text: 'Alpha' }, { text: 'Beta' }],
          correctOption: '9',
        })
      ).rejects.toThrow('out of range');
    });

    it('preserves multi-line question text with newlines', async () => {
      const q = 'Consider the following:\n1. First statement\n2. Second statement\nWhich is right?';
      const result = await adapter.createMultipleChoice({
        question: q,
        options: [{ text: '1 only' }, { text: '2 only' }],
        correctOption: 0,
      });
      expect(result.title).toContain('\n1. First statement\n2. Second statement\n');
    });

    it('validates all inputs before creating any Rem', async () => {
      const createSpy = vi.spyOn(plugin.rem, 'createRem');

      await expect(
        adapter.createMultipleChoice({
          question: 'Only one option?',
          options: [{ text: 'Solo' }],
          correctOption: 0,
        })
      ).rejects.toThrow('at least 2');

      await expect(
        adapter.createMultipleChoice({
          question: 'Duplicate options?',
          options: [{ text: 'Same' }, { text: ' Same ' }],
          correctOption: 0,
        })
      ).rejects.toThrow('Duplicate option text');

      await expect(
        adapter.createMultipleChoice({
          question: 'Missing correct text?',
          options: [{ text: 'A' }, { text: 'B' }],
          correctOption: 'C',
        })
      ).rejects.toThrow('must match exactly one option text');

      await expect(
        adapter.createMultipleChoice({
          question: 'Out of range?',
          options: [{ text: 'A' }, { text: 'B' }],
          correctOption: 2,
        })
      ).rejects.toThrow('out of range');

      await expect(
        adapter.createMultipleChoice({
          question: 'Missing parent?',
          options: [{ text: 'A' }, { text: 'B' }],
          correctOption: 0,
          parentRemId: 'does_not_exist',
        })
      ).rejects.toThrow('Parent note not found');

      await expect(
        adapter.createMultipleChoice({
          question: 'Blank hint?',
          options: [{ text: 'A' }, { text: 'B' }],
          correctOption: 0,
          frontCardHint: '   ',
        })
      ).rejects.toThrow('frontCardHint');

      expect(createSpy).not.toHaveBeenCalled();
      createSpy.mockRestore();
    });

    it('blocks creation when acceptWriteOperations is false', async () => {
      adapter.updateSettings({ acceptWriteOperations: false });
      const createSpy = vi.spyOn(plugin.rem, 'createRem');

      await expect(
        adapter.createMultipleChoice({
          question: 'Blocked?',
          options: [{ text: 'A' }, { text: 'B' }],
          correctOption: 0,
        })
      ).rejects.toThrow('Write operations are disabled');

      expect(createSpy).not.toHaveBeenCalled();
      createSpy.mockRestore();
    });

    it('removes every created Rem when a mid-creation step fails', async () => {
      const removedIds: string[] = [];
      const createdIds: string[] = [];
      const originalImpl = plugin.rem.createRem.getMockImplementation()!;
      plugin.rem.createRem.mockImplementation(async () => {
        const created = await originalImpl();
        if (created) {
          createdIds.push(created._id);
          const originalRemove = created.remove.bind(created);
          created.remove = async () => {
            removedIds.push(created._id);
            await originalRemove();
          };
        }
        return created;
      });

      const originalSetFeatures = RemAdapter.prototype.setRemFeatures;
      let cardItemCalls = 0;
      const setFeaturesSpy = vi
        .spyOn(adapter, 'setRemFeatures')
        .mockImplementation(async (params) => {
          if (params.isCardItem) {
            cardItemCalls += 1;
            if (cardItemCalls === 2) {
              throw new Error('simulated card item failure');
            }
          }
          return await originalSetFeatures.call(adapter, params);
        });

      try {
        await expect(
          adapter.createMultipleChoice({
            question: 'Rollback test?',
            options: [
              { text: 'First', rationale: 'Rationale 1' },
              { text: 'Second', rationale: 'Rationale 2' },
            ],
            correctOption: 0,
            explanation: 'Should not survive',
          })
        ).rejects.toThrow('simulated card item failure');

        // Removed in reverse creation order: option2, rationale1, option1, question
        expect(createdIds).toHaveLength(4);
        expect(removedIds).toEqual([...createdIds].reverse());
      } finally {
        plugin.rem.createRem.mockImplementation(originalImpl);
        setFeaturesSpy.mockRestore();
      }
    });

    it('returns resolved title even when createRem handle keeps stale empty text', async () => {
      const originalImpl = plugin.rem.createRem.getMockImplementation()!;
      let first = true;
      plugin.rem.createRem.mockImplementation(async () => {
        const created = await originalImpl();
        if (first && created) {
          first = false;
          // Live RemNote SDK returns an immutable snapshot handle whose .text
          // stays [] after setText(); title must come from the parsed rich text.
          created.setText = async () => undefined;
        }
        return created;
      });
      try {
        const result = await adapter.createMultipleChoice({
          question: 'Stale handle test?',
          options: [{ text: 'Alpha' }, { text: 'Beta' }],
          correctOption: 1,
        });
        expect(result.title).toBe('Stale handle test?');
      } finally {
        plugin.rem.createRem.mockImplementation(originalImpl);
      }
    });
  });

  describe('aliasDetails and createNote resolved title', () => {
    it('exposes aliasDetails with aliasRemId only in readNote full view', async () => {
      const rem = plugin.addTestRem('alias_details_note', 'Primary Name');
      rem.setAliasesMock([['Alt Name']]);

      const full = await adapter.readNote({
        remId: 'alias_details_note',
        view: 'full',
        contentMode: 'none',
      });
      expect(full.aliases).toEqual(['Alt Name']);
      expect(full.aliasDetails).toEqual([
        { aliasRemId: 'alias_details_note_alias_0', text: 'Alt Name' },
      ]);

      const standard = await adapter.readNote({
        remId: 'alias_details_note',
        view: 'standard',
        contentMode: 'none',
      });
      expect(standard.aliases).toEqual(['Alt Name']);
      expect(standard.aliasDetails).toBeUndefined();

      const compact = await adapter.readNote({
        remId: 'alias_details_note',
        view: 'compact',
        contentMode: 'none',
      });
      expect(compact.aliases).toBeUndefined();
      expect(compact.aliasDetails).toBeUndefined();
    });

    it('returns resolved primaryTitle in createNote titles[0] even when handle text stays stale', async () => {
      plugin.addTestRem('ref_target_resolved', 'Mercury');
      const originalCreateSingle = plugin.rem.createSingleRemWithMarkdown.getMockImplementation()!;
      plugin.rem.createSingleRemWithMarkdown.mockImplementation(async (markdown, parentId) => {
        const created = await originalCreateSingle(markdown, parentId);
        if (created) {
          // Simulate live RemNote SDK leaving placeholder text on the handle after setText().
          created.setText = async () => undefined;
        }
        return created;
      });
      try {
        const result = await adapter.createNote({
          title: 'About [[id:ref_target_resolved]]',
        });
        expect(result.titles).toEqual(['About [[Mercury]]']);
      } finally {
        plugin.rem.createSingleRemWithMarkdown.mockImplementation(originalCreateSingle);
      }
    });

    it('renders aliasId text for alias references in readTable and preserves primary targetRemId in inlineRefs', async () => {
      const tableRem = plugin.addTestRem('alias_render_table', 'Alias Render Table');
      const prop = new MockRem('alias_render_prop', 'Ref');
      prop.setIsPropertyMock(true);
      await prop.setParent(tableRem);

      const target = plugin.addTestRem('alias_render_target', 'PrimaryPlanet');
      target.setAliasesMock([['Morning Star']]);
      const [aliasRem] = await target.getAliases();
      // Register alias Rem in findOne store (as in real RemNote).
      plugin.addTestRem(aliasRem._id, 'Morning Star');

      const row = plugin.addTestRem('alias_render_row', 'Row 1');
      row.setTagPropertyValueMock('alias_render_prop', [
        '',
        { i: 'q', _id: 'alias_render_target', aliasId: aliasRem._id, pin: false },
        '',
      ] as unknown as never);
      tableRem.setTaggedRemsMock([row]);

      const tableResult = await adapter.readTable({ tableRemId: 'alias_render_table' });
      expect(tableResult.rows[0].values.alias_render_prop).toBe('[[Morning Star]]');

      const note = plugin.addTestRem('alias_render_note', 'Placeholder');
      note.text = [
        'See ',
        { i: 'q', _id: 'alias_render_target', aliasId: aliasRem._id, pin: false },
      ] as unknown as never;
      const readResult = await adapter.readNote({
        remId: 'alias_render_note',
        view: 'full',
        contentMode: 'none',
      });
      expect(readResult.title).toBe('See [[Morning Star]]');
      expect(readResult.inlineRefs).toEqual([
        { text: 'Morning Star', targetRemId: 'alias_render_target', kind: 'rem' },
      ]);

      // Falls back to primary Rem title if aliasId cannot be resolved.
      row.setTagPropertyValueMock('alias_render_prop', [
        '',
        { i: 'q', _id: 'alias_render_target', aliasId: 'missing_alias_id', pin: false },
        '',
      ] as unknown as never);
      const fallbackResult = await adapter.readTable({ tableRemId: 'alias_render_table' });
      expect(fallbackResult.rows[0].values.alias_render_prop).toBe('[[PrimaryPlanet]]');
    });

    it('falls back to refRem.getAliases() when findOne(aliasId) returns undefined', async () => {
      const tableRem = plugin.addTestRem('alias_fallback_table', 'Alias Fallback Table');
      const prop = new MockRem('alias_fallback_prop', 'Ref');
      prop.setIsPropertyMock(true);
      await prop.setParent(tableRem);

      const target = plugin.addTestRem('alias_fallback_target', 'PrimaryPlanet');
      target.setAliasesMock([['Evening Star']]);
      const [aliasRem] = await target.getAliases();
      // Intentionally do NOT register aliasRem in plugin.rems so findOne(aliasId) returns undefined.

      const row = plugin.addTestRem('alias_fallback_row', 'Row 1');
      row.setTagPropertyValueMock('alias_fallback_prop', [
        '',
        { i: 'q', _id: 'alias_fallback_target', aliasId: aliasRem._id, pin: false },
        '',
      ] as unknown as never);
      tableRem.setTaggedRemsMock([row]);

      const tableResult = await adapter.readTable({ tableRemId: 'alias_fallback_table' });
      expect(tableResult.rows[0].values.alias_fallback_prop).toBe('[[Evening Star]]');
    });
  });

  describe('getDailyDoc', () => {
    it('uses getTodaysDoc when date is omitted and falls back to getDailyDoc when absent', async () => {
      const todayDoc = plugin.addTestRem('today_doc_1', 'December 21st, 2026');
      const todayChild = plugin.addTestRem('today_child_1', 'Morning note');
      await todayChild.setParent(todayDoc);
      const getTodaysDoc = vi.fn(async () => todayDoc);
      (
        plugin.date as unknown as { getTodaysDoc?: () => Promise<MockRem | undefined> }
      ).getTodaysDoc = getTodaysDoc;

      try {
        const result = await adapter.getDailyDoc({
          view: 'full',
          contentMode: 'markdown',
          depth: 1,
        });
        expect(getTodaysDoc).toHaveBeenCalledTimes(1);
        expect(plugin.date.getDailyDoc).not.toHaveBeenCalled();
        expect(result.remId).toBe('today_doc_1');
        expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(result.content).toContain('Morning note');
      } finally {
        delete (plugin.date as unknown as { getTodaysDoc?: () => Promise<MockRem | undefined> })
          .getTodaysDoc;
      }

      const fallback = await adapter.getDailyDoc({ contentMode: 'none', view: 'compact' });
      expect(plugin.date.getDailyDoc).toHaveBeenCalledTimes(1);
      expect(fallback.remId).toBe('daily_doc');
      expect(fallback.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('passes a local-noon Date to getDailyDoc for an explicit YYYY-MM-DD date and rejects invalid dates', async () => {
      const specificDoc = plugin.addTestRem('daily_doc', 'January 15th, 2026');
      const dailyItem = plugin.addTestRem('daily_item_1', 'Focus item');
      await dailyItem.setParent(specificDoc);

      const result = await adapter.getDailyDoc({
        date: '2026-01-15',
        contentMode: 'structured',
        depth: 1,
        view: 'standard',
      });
      expect(result.date).toBe('2026-01-15');
      expect(result.remId).toBe('daily_doc');
      expect(result.contentStructured?.[0]?.title).toBe('Focus item');

      const calledDate = plugin.date.getDailyDoc.mock.calls.at(-1)?.[0] as Date;
      expect(calledDate.getFullYear()).toBe(2026);
      expect(calledDate.getMonth()).toBe(0);
      expect(calledDate.getDate()).toBe(15);
      expect(calledDate.getHours()).toBe(12);

      await expect(adapter.getDailyDoc({ date: '2026/01/15' })).rejects.toThrow(/YYYY-MM-DD/);
      await expect(adapter.getDailyDoc({ date: '2026-02-30' })).rejects.toThrow(
        /valid calendar date/
      );
      await expect(adapter.getDailyDoc({ date: '   ' })).rejects.toThrow(/date/i);
    });

    it('throws when getTodaysDoc returns undefined instead of silently creating a doc', async () => {
      const getTodaysDoc = vi.fn(async () => undefined);
      (
        plugin.date as unknown as { getTodaysDoc?: () => Promise<MockRem | undefined> }
      ).getTodaysDoc = getTodaysDoc;
      try {
        await expect(adapter.getDailyDoc()).rejects.toThrow(/Daily document not found/);
        expect(plugin.date.getDailyDoc).not.toHaveBeenCalled();
      } finally {
        delete (plugin.date as unknown as { getTodaysDoc?: () => Promise<MockRem | undefined> })
          .getTodaysDoc;
      }
    });
  });

  describe('createMultipleChoice tagRemIds', () => {
    it('validates tagRemIds before creating any Rem', async () => {
      plugin.rem.createRem.mockClear();
      await expect(
        adapter.createMultipleChoice({
          question: 'Should not exist?',
          options: [{ text: 'A' }, { text: 'B' }],
          correctOption: 0,
          tagRemIds: ['missing_tag_id'],
        })
      ).rejects.toThrow(/Tag not found: missing_tag_id/);
      expect(plugin.rem.createRem).not.toHaveBeenCalled();

      await expect(
        adapter.createMultipleChoice({
          question: 'Should not exist?',
          options: [{ text: 'A' }, { text: 'B' }],
          correctOption: 0,
          tagRemIds: ['   '],
        })
      ).rejects.toThrow(/tagRemIds\[0\]/);
      expect(plugin.rem.createRem).not.toHaveBeenCalled();
    });

    it('dedupes tagRemIds, routes via updateTags (powerups via addPowerup), and echoes tagRemIds', async () => {
      const regularTag = plugin.addTestRem('mcq_regular_tag', 'Physics');
      const todoPowerup = plugin.addTestPowerupRem('t', 'mcq_todo_powerup', 'Todo');
      const updateTagsSpy = vi.spyOn(adapter, 'updateTags');

      try {
        const result = await adapter.createMultipleChoice({
          question: 'Which force binds nucleons?',
          options: [{ text: 'Gravity' }, { text: 'Strong nuclear' }],
          correctOption: 'Strong nuclear',
          tagRemIds: [regularTag._id, todoPowerup._id, ` ${regularTag._id} `],
        });
        expect(result.tagRemIds).toEqual(['mcq_regular_tag', 'mcq_todo_powerup']);
        expect(updateTagsSpy).toHaveBeenCalledWith({
          remId: result.questionRemId,
          addTagRemIds: ['mcq_regular_tag', 'mcq_todo_powerup'],
        });
        const questionRem = await plugin.rem.findOne(result.questionRemId);
        expect(questionRem).toBeDefined();
        expect(questionRem!.getTags()).toContain('mcq_regular_tag');
        expect(await questionRem!.hasPowerup('t')).toBe(true);
      } finally {
        updateTagsSpy.mockRestore();
      }
    });

    it('rolls back created question Rem if updateTags rejects a custom powerup tag', async () => {
      const customPowerup = plugin.addTestRem('mcq_custom_powerup', 'CustomPU');
      customPowerup.setIsPowerupMock(true);
      const createdIds: string[] = [];
      const removedIds: string[] = [];
      const originalCreateRem = plugin.rem.createRem.getMockImplementation()!;
      plugin.rem.createRem.mockImplementation(async () => {
        const created = await originalCreateRem();
        createdIds.push(created._id);
        const origRemove = created.remove.bind(created);
        created.remove = async () => {
          removedIds.push(created._id);
          await origRemove();
        };
        return created;
      });
      try {
        await expect(
          adapter.createMultipleChoice({
            question: 'Will roll back?',
            options: [{ text: 'Yes' }, { text: 'No' }],
            correctOption: 0,
            tagRemIds: [customPowerup._id],
          })
        ).rejects.toThrow(/custom powerup/i);
        expect(createdIds.length).toBeGreaterThan(0);
        expect(removedIds).toEqual([...createdIds].reverse());
      } finally {
        plugin.rem.createRem.mockImplementation(originalCreateRem);
      }
    });
  });

  describe('0.25.0 table & bulk upgrades', () => {
    it('stores literal: true text values without markdown emphasis parsing in setProperty and createTableRow', async () => {
      const table = plugin.addTestRem('lit_table', 'Literal Table');
      table.setIsTableMock(true);
      const prop = plugin.addTestRem('lit_prop', 'Question');
      prop.setIsPropertyMock(true);
      await prop.setParent(table);

      const created = await adapter.createTableRow({
        tableRemId: 'lit_table',
        title: 'Q1',
        values: {
          lit_prop: {
            kind: 'text',
            text: 'Fill ______ and *star*',
            literal: true,
          },
        },
      });
      const row = await plugin.rem.findOne(created.remId);
      expect(await row!.getTagPropertyValue('lit_prop')).toEqual(['Fill ______ and *star*']);

      await adapter.setProperty({
        remId: created.remId,
        tagRemId: 'lit_table',
        propertyRemId: 'lit_prop',
        value: { kind: 'text', text: 'Updated ______ blank', literal: true },
      });
      expect(await row!.getTagPropertyValue('lit_prop')).toEqual(['Updated ______ blank']);

      await adapter.setProperty({
        remId: created.remId,
        tagRemId: 'lit_table',
        propertyRemId: 'lit_prop',
        value: { kind: 'text', text: '', literal: true },
      });
      expect(await row!.getTagPropertyValue('lit_prop')).toEqual([]);
    });

    it('validates supplied property IDs in O(k) without scanning table children in setProperty and createTableRow', async () => {
      const table = plugin.addTestRem('fast_table', 'Huge Table');
      table.setIsTableMock(true);
      const prop = plugin.addTestRem('fast_prop', 'Col');
      prop.setIsPropertyMock(true);
      await prop.setParent(table);
      const getChildrenSpy = vi.spyOn(table, 'getChildrenRem');

      try {
        const created = await adapter.createTableRow({
          tableRemId: 'fast_table',
          title: 'Row 1',
          values: { fast_prop: { kind: 'text', text: 'ok' } },
        });
        await adapter.setProperty({
          remId: created.remId,
          tagRemId: 'fast_table',
          propertyRemId: 'fast_prop',
          value: { kind: 'text', text: 'ok2' },
        });
        expect(getChildrenSpy).not.toHaveBeenCalled();

        await expect(
          adapter.createTableRow({
            tableRemId: 'fast_table',
            title: 'Bad Row',
            values: { missing_prop: { kind: 'text', text: 'nope' } },
          })
        ).rejects.toThrow(/missing_prop is not a property child of table fast_table/);
        expect(getChildrenSpy).not.toHaveBeenCalled();
      } finally {
        getChildrenSpy.mockRestore();
      }
    });

    it('returns schemaOnly columns with select options and skips taggedRem()', async () => {
      const table = plugin.addTestRem('schema_table', 'Schema Table');
      const statusProp = new MockRem('schema_status_prop', 'Status');
      statusProp.setIsPropertyMock(true);
      await statusProp.setParent(table);
      const optOpen = new MockRem('opt_open', 'Open');
      await optOpen.setParent(statusProp);
      const optDone = new MockRem('opt_done', 'Done');
      await optDone.setParent(statusProp);

      const noteProp = new MockRem('schema_note_prop', 'Note');
      noteProp.setIsPropertyMock(true);
      await noteProp.setParent(table);

      const taggedSpy = vi.spyOn(table, 'taggedRem');

      try {
        const result = await adapter.readTable({
          tableRemId: 'schema_table',
          schemaOnly: true,
        });
        expect(taggedSpy).not.toHaveBeenCalled();
        expect(result.schemaOnly).toBe(true);
        expect(result.rows).toEqual([]);
        expect(result.totalRows).toBe(0);
        expect(result.rowsReturned).toBe(0);
        expect(result.columns).toEqual([
          {
            propertyId: 'schema_status_prop',
            name: 'Status',
            type: 'text',
            options: [
              { optionId: 'opt_open', name: 'Open' },
              { optionId: 'opt_done', name: 'Done' },
            ],
          },
          {
            propertyId: 'schema_note_prop',
            name: 'Note',
            type: 'text',
          },
        ]);
      } finally {
        taggedSpy.mockRestore();
      }
    });

    it('exposes isTable: true on readNote and listChildren when view !== compact', async () => {
      const parent = plugin.addTestRem('tbl_parent', 'Exam Data');
      const tableDoc = plugin.addTestRem('tbl_real', 'pquestions');
      tableDoc.setIsDocumentMock(true);
      tableDoc.setIsTableMock(true);
      await tableDoc.setParent(parent);

      const portalDoc = plugin.addTestRem('tbl_fake', 'pquestions');
      portalDoc.setIsDocumentMock(true);
      await portalDoc.setParent(parent);

      const readStd = await adapter.readNote({
        remId: 'tbl_real',
        view: 'standard',
        contentMode: 'none',
      });
      expect(readStd.isTable).toBe(true);

      const readCompact = await adapter.readNote({
        remId: 'tbl_real',
        view: 'compact',
        contentMode: 'none',
      });
      expect(readCompact.isTable).toBeUndefined();

      const listed = await adapter.listChildren({ parentRemId: 'tbl_parent', view: 'standard' });
      const byId = new Map(listed.children.map((c) => [c.remId, c]));
      expect(byId.get('tbl_real')?.isTable).toBe(true);
      expect(byId.get('tbl_fake')?.isTable).toBeUndefined();
    });
  });

  describe('getReferencingRems', () => {
    it('deduplicates, sorts deterministically, classifies primary/alias/both/inline/sdk_reported, and works read-only', async () => {
      adapter.updateSettings({ acceptWriteOperations: false });
      const concept = plugin.addTestRem('concept_inflation', 'Inflation');
      const rPrimary = plugin.addTestRem('ref_1', '');
      rPrimary.text = ['See ', { i: 'q', _id: concept._id }] as unknown as string[];
      const rAlias = plugin.addTestRem('ref_2', '');
      rAlias.text = [
        'Kannada ',
        { i: 'q', _id: concept._id, aliasId: 'alias_kn' },
      ] as unknown as string[];
      const rBoth = plugin.addTestRem('ref_3', '');
      rBoth.text = [
        { i: 'q', _id: concept._id },
        ' / ',
        { i: 'q', _id: concept._id, aliasId: 'alias_kn' },
      ] as unknown as string[];
      const rInline = plugin.addTestRem('ref_4', '');
      rInline.text = [{ i: 'm', text: 'link', qId: concept._id }] as unknown as string[];
      const rSdk = plugin.addTestRem('ref_5', 'Metadata reference only');

      // Intentionally unsorted with duplicate
      concept.setReferencingRemsMock([rSdk, rPrimary, rPrimary, rBoth, rAlias, rInline]);

      const page1 = await adapter.getReferencingRems({
        remId: concept._id,
        limit: 3,
        offset: 0,
        view: 'full',
      });
      expect(page1.totalRaw).toBe(6);
      expect(page1.totalUnique).toBe(5);
      expect(page1.totalCount).toBe(5);
      expect(page1.hasMore).toBe(true);
      expect(page1.nextOffset).toBe(3);
      expect(page1.results.map((r) => r.remId)).toEqual(['ref_1', 'ref_2', 'ref_3']);
      expect(page1.results[0].referenceKind).toBe('primary');
      expect(page1.results[1].referenceKind).toBe('alias');
      expect(page1.results[1].aliasIds).toEqual(['alias_kn']);
      expect(page1.results[2].referenceKind).toBe('both');
      expect(page1.results[2].aliasIds).toEqual(['alias_kn']);
      expect(page1.results[0].rawText).toEqual(rPrimary.text);

      const page2 = await adapter.getReferencingRems({
        remId: concept._id,
        limit: 3,
        offset: 3,
      });
      expect(page2.hasMore).toBe(false);
      expect(page2.nextOffset).toBeUndefined();
      expect(page2.results.map((r) => r.remId)).toEqual(['ref_4', 'ref_5']);
      expect(page2.results[0].referenceKind).toBe('inline_link');
      expect(page2.results[1].referenceKind).toBe('sdk_reported');
    });

    it('filters by tagRemId resolving property-cell parent rows and supports includeParentTagged=false and parentRemId', async () => {
      const concept = plugin.addTestRem('concept_inf2', 'Inflation');
      const pqTag = plugin.addTestRem('tag_pquestions', 'pquestions');
      const otherTag = plugin.addTestRem('tag_other', 'other');

      const pqRow = plugin.addTestRem('pq_row_1', 'PTGS-2025-1/');
      pqRow.setTagRemsMock([pqTag]);
      const propCell = plugin.addTestRem('pq_cell_1', '');
      propCell.setIsPropertyMock(true);
      propCell.text = ['concepts'] as unknown as string[];
      propCell.backText = [{ i: 'q', _id: concept._id }] as unknown as string[];
      await propCell.setParent(pqRow);

      const directRow = plugin.addTestRem('pq_row_direct', '');
      directRow.setTagRemsMock([pqTag]);
      directRow.text = ['Direct ', { i: 'q', _id: concept._id }] as unknown as string[];

      const unrelated = plugin.addTestRem('other_ref', '');
      unrelated.setTagRemsMock([otherTag]);
      unrelated.text = ['Other ', { i: 'q', _id: concept._id }] as unknown as string[];

      concept.setReferencingRemsMock([propCell, directRow, unrelated]);

      const withParents = await adapter.getReferencingRems({
        remId: concept._id,
        tagRemId: pqTag._id,
      });
      expect(withParents.totalCount).toBe(2);
      const byId = new Map(withParents.results.map((r) => [r.remId, r]));
      expect(byId.get('pq_cell_1')).toMatchObject({
        isProperty: true,
        parentRemId: 'pq_row_1',
        parentTitle: 'PTGS-2025-1/',
        matchedTagOn: 'parent',
        parentTags: [{ tagRemId: 'tag_pquestions', name: 'pquestions' }],
        referenceKind: 'primary',
      });
      expect(byId.get('pq_row_direct')).toMatchObject({
        matchedTagOn: 'self',
        tags: [{ tagRemId: 'tag_pquestions', name: 'pquestions' }],
      });

      const selfOnly = await adapter.getReferencingRems({
        remId: concept._id,
        tagRemId: pqTag._id,
        includeParentTagged: false,
      });
      expect(selfOnly.totalCount).toBe(1);
      expect(selfOnly.results[0].remId).toBe('pq_row_direct');

      const byParent = await adapter.getReferencingRems({
        remId: concept._id,
        parentRemId: pqRow._id,
      });
      expect(byParent.results.map((r) => r.remId)).toEqual(['pq_cell_1']);
    });

    it('rejects missing target Rem ID and invalid pagination parameters', async () => {
      await expect(adapter.getReferencingRems({ remId: 'missing_concept' })).rejects.toThrow(
        'Note not found: missing_concept'
      );
      plugin.addTestRem('valid_concept', 'Valid');
      await expect(
        adapter.getReferencingRems({ remId: 'valid_concept', limit: 0 })
      ).rejects.toThrow('limit must be an integer between 1 and 150');
      await expect(
        adapter.getReferencingRems({ remId: 'valid_concept', offset: -1 })
      ).rejects.toThrow('offset must be a non-negative integer');
    });
  });
});
