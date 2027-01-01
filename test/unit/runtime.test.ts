import {
  FocusEvents,
  RemType,
  SettingEvents,
  SidebarEvents,
  WindowEvents,
} from '@remnote/plugin-sdk';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  initializeBridgeRuntime,
  shutdownBridgeRuntime,
  type BridgeRuntime,
  MAX_HISTORY,
  getBridgeInstallMode,
} from '../../src/bridge/runtime';
import { MockRem, MockRemNotePlugin, MockWebSocket } from '../helpers/mocks';
import { RemAdapter } from '../../src/api/rem-adapter';
import {
  DEVTOOLS_EXECUTE_EVENT,
  DEVTOOLS_RESULT_EVENT,
  type DevToolsResultDetail,
} from '../../src/widgets/devtools-bridge-executor';
import {
  BRIDGE_UI_COMMAND_STORAGE_KEY,
  BRIDGE_UI_SNAPSHOT_STORAGE_KEY,
  isSerializedBridgeRuntimeSnapshot,
} from '../../src/widgets/runtime-ui-bridge';
import {
  SETTING_WS_URL,
  SETTING_AUTH_TOKEN,
  SETTING_ACCEPT_WRITE_OPERATIONS,
  SETTING_ACCEPT_REPLACE_OPERATION,
  SETTING_ACCEPT_DELETE_OPERATION,
  SETTING_AUTO_TAG_ENABLED,
  SETTING_AUTO_TAG_REM_ID,
  SETTING_JOURNAL_PREFIX,
  SETTING_JOURNAL_TIMESTAMP,
  SETTING_DEFAULT_PARENT,
} from '../../src/settings';
import { wait } from '../helpers/test-server';

global.WebSocket = MockWebSocket as unknown as typeof WebSocket;

const TEST_COMPANION_VERSION = '1.2.3';

describe('Bridge runtime', () => {
  let plugin: MockRemNotePlugin;
  let runtime: BridgeRuntime;

  beforeEach(async () => {
    MockWebSocket.reset();
    plugin = new MockRemNotePlugin();
    plugin.setTestSetting(SETTING_ACCEPT_WRITE_OPERATIONS, true);
    plugin.setTestSetting(SETTING_ACCEPT_REPLACE_OPERATION, false);
    plugin.setTestSetting(SETTING_AUTO_TAG_ENABLED, true);
    plugin.setTestSetting(SETTING_AUTO_TAG_REM_ID, '');
    plugin.setTestSetting(SETTING_JOURNAL_PREFIX, '');
    plugin.setTestSetting(SETTING_JOURNAL_TIMESTAMP, true);
    plugin.setTestSetting(SETTING_DEFAULT_PARENT, '');
  });

  afterEach(() => {
    shutdownBridgeRuntime();
    vi.useRealTimers();
    MockWebSocket.reset();
  });

  it('starts the bridge runtime with settings-loaded WebSocket connection on initialization', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:4555');
    plugin.rootURL = 'http://localhost:8080/';

    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const snapshot = runtime.getSnapshot();
    expect(snapshot.wsUrl).toBe('ws://127.0.0.1:4555');
    expect(snapshot.status).toBe('connected');
    expect(snapshot.bridgeVersion).toBe(__PLUGIN_VERSION__);
    expect(snapshot.installMode).toBe('development');
    expect(snapshot.reconnectAttempts).toBe(0);
    expect(snapshot.maxReconnectAttempts).toBe(10);
    expect(MockWebSocket.instances.at(-1)?.url).toBe('ws://127.0.0.1:4555');
    expect(snapshot.logs.some((entry) => entry.message.includes('RemAdapter initialized'))).toBe(
      true
    );
  });

  it('sends the configured WebSocket auth token in the hello message', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    plugin.setTestSetting(SETTING_AUTH_TOKEN, '  shared-secret  ');

    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const sent = MockWebSocket.instances.at(-1)?.sentMessages ?? [];
    const hello = sent
      .map((message) => JSON.parse(message))
      .find((message) => message.type === 'hello');
    expect(hello).toMatchObject({
      type: 'hello',
      version: __PLUGIN_VERSION__,
      authToken: 'shared-secret',
    });

    plugin.setTestSetting(SETTING_AUTH_TOKEN, '');
    plugin.emitEvent(SettingEvents.SettingChanged, {}, SETTING_AUTH_TOKEN);
    await wait(20);
    const latest = MockWebSocket.instances.at(-1)?.sentMessages ?? [];
    const nextHello = latest
      .map((message) => JSON.parse(message))
      .find((message) => message.type === 'hello');
    expect(nextHello).toBeDefined();
    expect(nextHello).not.toHaveProperty('authToken');
  });

  it('maps localhost build URLs to development install mode', () => {
    expect(getBridgeInstallMode('http://localhost:8080/')).toBe('development');
    expect(getBridgeInstallMode('https://example.test/plugin/')).toBe('marketplace');
  });

  it('handles devtools requests while no widget is mounted', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const resultPromise = new Promise<DevToolsResultDetail>((resolve) => {
      window.addEventListener(
        DEVTOOLS_RESULT_EVENT,
        (event) => resolve((event as CustomEvent<DevToolsResultDetail>).detail),
        { once: true }
      );
    });

    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-create',
          action: 'create_note',
          payload: {
            title: 'Background runtime note',
            aliases: ['Background Alias'],
          },
        },
      })
    );

    const result = await resultPromise;
    const snapshot = runtime.getSnapshot();

    expect(result.ok).toBe(true);
    expect(result.action).toBe('create_note');
    expect(snapshot.stats.created).toBe(1);
    expect(snapshot.history[0]?.action).toBe('create');
    expect(snapshot.history[0]?.id).toBe('h-1');
    const createdRem = await plugin.rem.findOne(snapshot.history[0]?.remIds?.[0] ?? '');
    expect((await createdRem!.getAliases()).map((alias) => alias.text)).toEqual([
      ['Background Alias'],
    ]);
    expect(
      snapshot.logs.some((entry) => entry.message.includes('DevTools execute: create_note'))
    ).toBe(true);

    const updateResultPromise = new Promise<DevToolsResultDetail>((resolve) => {
      window.addEventListener(
        DEVTOOLS_RESULT_EVENT,
        (event) => resolve((event as CustomEvent<DevToolsResultDetail>).detail),
        { once: true }
      );
    });
    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-update-aliases',
          action: 'update_note',
          payload: {
            remId: createdRem!._id,
            addAliases: ['Updated Alias'],
            removeAliases: ['Background Alias'],
          },
        },
      })
    );

    expect((await updateResultPromise).ok).toBe(true);
    expect((await createdRem!.getAliases()).map((alias) => alias.text)).toEqual([
      ['Updated Alias'],
    ]);

    const highlightResultPromise = new Promise<DevToolsResultDetail>((resolve) => {
      window.addEventListener(
        DEVTOOLS_RESULT_EVENT,
        (event) => resolve((event as CustomEvent<DevToolsResultDetail>).detail),
        { once: true }
      );
    });
    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-update-highlight',
          action: 'update_note',
          payload: {
            remId: createdRem!._id,
            highlight: 3,
          },
        },
      })
    );

    expect((await highlightResultPromise).ok).toBe(true);
    expect(createdRem!.text).toEqual([{ i: 'm', text: 'Background runtime note', h: 3 }]);
  });

  it('serializes bridge actions FIFO while exempting get_status', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const order: string[] = [];
    let releaseCreate!: () => void;
    const createGate = new Promise<void>((resolve) => {
      releaseCreate = resolve;
    });
    const createSpy = vi.spyOn(RemAdapter.prototype, 'createNote').mockImplementation(async () => {
      order.push('create-started');
      await createGate;
      order.push('create-finished');
      return { remIds: ['queued_rem'], titles: ['Queued'], parentRemIds: [null] };
    });
    const updateSpy = vi.spyOn(RemAdapter.prototype, 'updateNote').mockImplementation(async () => {
      order.push('update-started');
      return { remIds: ['queued_rem'], titles: ['Queued'] };
    });

    const results = new Map<string, DevToolsResultDetail>();
    const collect = (event: Event) => {
      const detail = (event as CustomEvent<DevToolsResultDetail>).detail;
      results.set(detail.id, detail);
    };
    window.addEventListener(DEVTOOLS_RESULT_EVENT, collect);

    const dispatch = (id: string, action: string, payload: Record<string, unknown>) =>
      window.dispatchEvent(
        new CustomEvent(DEVTOOLS_EXECUTE_EVENT, { detail: { id, action, payload } })
      );

    try {
      dispatch('queue-create', 'create_note', { title: 'Queued' });
      dispatch('queue-update', 'update_note', { remId: 'queued_rem', title: 'Renamed' });
      await wait(30);

      // The update must not start while the create is still in flight.
      expect(order).toEqual(['create-started']);
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(updateSpy).not.toHaveBeenCalled();

      // get_status bypasses the queue and reports live queue health.
      dispatch('queue-status', 'get_status', {});
      await wait(30);
      expect(results.get('queue-status')?.ok).toBe(true);
      expect(results.get('queue-status')?.result).toMatchObject({
        queueDepth: 2,
        inFlightAction: 'create_note',
      });
      expect(
        typeof (results.get('queue-status')?.result as { inFlightMs?: unknown }).inFlightMs
      ).toBe('number');
      expect(results.has('queue-create')).toBe(false);

      releaseCreate();
      for (let i = 0; i < 50 && results.size < 3; i++) {
        await wait(10);
      }

      expect(results.get('queue-create')?.ok).toBe(true);
      expect(results.get('queue-update')?.ok).toBe(true);
      expect(order).toEqual(['create-started', 'create-finished', 'update-started']);

      dispatch('queue-status-idle', 'get_status', {});
      for (let i = 0; i < 50 && !results.has('queue-status-idle'); i++) {
        await wait(10);
      }
      const idleStatus = results.get('queue-status-idle')?.result as Record<string, unknown>;
      expect(idleStatus.queueDepth).toBe(0);
      expect(idleStatus.inFlightAction).toBeUndefined();
      expect(idleStatus.inFlightMs).toBeUndefined();
    } finally {
      window.removeEventListener(DEVTOOLS_RESULT_EVENT, collect);
      createSpy.mockRestore();
      updateSpy.mockRestore();
    }
  });

  it('applies plugin setting changes immediately without opening the sidebar panel', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    plugin.setTestSetting(SETTING_ACCEPT_DELETE_OPERATION, false);
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const getStatus = async (id: string) =>
      new Promise<DevToolsResultDetail>((resolve) => {
        window.addEventListener(
          DEVTOOLS_RESULT_EVENT,
          (event) => resolve((event as CustomEvent<DevToolsResultDetail>).detail),
          { once: true }
        );
        window.dispatchEvent(
          new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
            detail: { id, action: 'get_status', payload: {} },
          })
        );
      });

    const before = await getStatus('status-before-setting-change');
    expect(before.ok).toBe(true);
    expect((before.result as { acceptDeleteOperation?: boolean }).acceptDeleteOperation).toBe(
      false
    );

    plugin.setTestSetting(SETTING_ACCEPT_DELETE_OPERATION, true);
    plugin.emitEvent(
      SettingEvents.SettingChanged,
      { id: SETTING_ACCEPT_DELETE_OPERATION },
      SETTING_ACCEPT_DELETE_OPERATION
    );
    await wait(20);

    const after = await getStatus('status-after-setting-change');
    expect((after.result as { acceptDeleteOperation?: boolean }).acceptDeleteOperation).toBe(true);

    const removeListenerSpy = vi.spyOn(plugin.event, 'removeListener');
    shutdownBridgeRuntime();
    expect(removeListenerSpy).toHaveBeenCalledWith(
      SettingEvents.SettingChanged,
      SETTING_ACCEPT_DELETE_OPERATION,
      expect.any(Function)
    );
  });

  it('handles P1 actions via devtools requests', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const run = (id: string, action: string, payload: Record<string, unknown>) =>
      new Promise<DevToolsResultDetail>((resolve) => {
        window.addEventListener(
          DEVTOOLS_RESULT_EVENT,
          (event) => resolve((event as CustomEvent<DevToolsResultDetail>).detail),
          { once: true }
        );
        window.dispatchEvent(
          new CustomEvent(DEVTOOLS_EXECUTE_EVENT, { detail: { id, action, payload } })
        );
      });

    const tableResult = await run('p1-table', 'create_table', {
      title: 'Runtime Table',
      columns: [{ name: 'Status' }],
    });
    expect(tableResult.ok).toBe(true);
    const table = tableResult.result as {
      tableRemId: string;
      columns: Array<{ propertyId: string }>;
    };
    const rowResult = await run('p1-row', 'create_table_row', {
      tableRemId: table.tableRemId,
      title: 'Row One',
      values: { [table.columns[0].propertyId]: { kind: 'text', text: 'Active' } },
    });
    expect(rowResult.ok).toBe(true);
    const propertyValuesResult = await run('p1-property-values', 'get_property_values', {
      remIds: [(rowResult.result as { remId: string }).remId],
      propertyRemId: table.columns[0].propertyId,
    });
    expect(propertyValuesResult.ok).toBe(true);
    expect(propertyValuesResult.result).toMatchObject({
      propertyRemId: table.columns[0].propertyId,
      propertyTitle: 'Status',
      values: [{ value: 'Active' }],
    });

    const portalResult = await run('p1-portal', 'manage_portal', {
      operation: 'create',
      title: 'Portal',
    });
    expect(portalResult.ok).toBe(true);
    const linkResult = await run('p1-link', 'create_link_rem', {
      url: 'https://example.com',
      title: 'Example',
    });
    expect(linkResult.ok).toBe(true);

    const rem = plugin.addTestRem('p1_runtime_rem', 'Note');
    plugin.addTestRem('p1_runtime_target', 'Target');
    const fontResult = await run('p1-font', 'set_font_size', { remId: rem._id, size: 'H2' });
    expect((fontResult.result as { fontSize: string }).fontSize).toBe('H2');
    const tokensResult = await run('p1-tokens', 'update_note', {
      remId: rem._id,
      richText: [
        { type: 'text', value: 'See ' },
        { type: 'rem', remId: 'p1_runtime_target' },
      ],
    });
    expect(tokensResult.ok).toBe(true);
    expect(rem.text).toEqual([
      'See ',
      expect.objectContaining({ i: 'q', _id: 'p1_runtime_target' }),
    ]);
    const hintResult = await run('p1-hints', 'update_note', {
      remId: rem._id,
      frontCardHint: 'Runtime hint',
    });
    expect(hintResult.ok).toBe(true);
    expect(hintResult.result).toMatchObject({ frontCardHint: 'Runtime hint' });
    expect(rem.text).toEqual([
      expect.objectContaining({ i: 'm', text: 'Runtime hint', 'card-hint-back': true }),
      'See ',
      expect.objectContaining({ i: 'q', _id: 'p1_runtime_target' }),
    ]);
    const clearHintResult = await run('p1-hints-clear', 'update_note', {
      remId: rem._id,
      frontCardHint: null,
    });
    expect(clearHintResult.ok).toBe(true);
    expect(clearHintResult.result).toMatchObject({ frontCardHint: null });
    const richResult = await run('p1-rich', 'set_rich_text', {
      remId: rem._id,
      richText: ['plain ', { i: 'm', text: 'bold', b: true }],
    });
    expect(richResult.ok).toBe(true);
    plugin.addTestRem('p1_runtime_source', 'PDF');
    const sourceResult = await run('p1-source', 'add_source', {
      remId: rem._id,
      sourceRemId: 'p1_runtime_source',
    });
    expect(sourceResult.ok).toBe(true);

    const imageRem = plugin.addTestRem('p1_runtime_image', '');
    imageRem.text = [
      { i: 'i', url: 'https://example.com/a.png', width: 100, height: 50 },
    ] as unknown as string[];
    const imageResult = await run('p1-image', 'set_image_size', {
      remId: imageRem._id,
      width: 200,
    });
    expect((imageResult.result as { imagesResized: number }).imagesResized).toBe(1);

    const queryResult = await run('p1-query', 'query_cards', {
      rootRemId: rem._id,
      fields: ['remId'],
    });
    expect(queryResult.ok).toBe(true);
    expect((queryResult.result as { results: unknown[] }).results).toHaveLength(1);
  });

  it('handles read_table action via devtools request', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');

    // Set up a mock table with properties and tagged rems
    const tableRem = plugin.addTestRem('table_1', 'TestTable', 'TestTable');
    // Add property as a child of the table
    const propertyRem = new MockRem('prop_1', 'Name');
    propertyRem.setIsPropertyMock(true);
    propertyRem.setPropertyTypeMock('text');
    await propertyRem.setParent(tableRem as never);

    // Set up tagged rows
    const taggedRow = plugin.addTestRem('row_1', 'Row 1');
    taggedRow.setTagPropertyValueMock('prop_1', ['Value 1']);
    tableRem.setTaggedRemsMock([taggedRow]);

    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const resultPromise = new Promise<DevToolsResultDetail>((resolve) => {
      window.addEventListener(
        DEVTOOLS_RESULT_EVENT,
        (event) => resolve((event as CustomEvent<DevToolsResultDetail>).detail),
        { once: true }
      );
    });

    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-read-table',
          action: 'read_table',
          payload: {
            tableTitle: 'TestTable',
            limit: 10,
            offset: 0,
          },
        },
      })
    );

    const result = await resultPromise;
    const snapshot = runtime.getSnapshot();

    expect(result.ok).toBe(true);
    expect(result.action).toBe('read_table');
    expect(snapshot.history[0]?.action).toBe('read');
    expect(snapshot.history[0]?.titles).toContain('TestTable');
  });

  it('handles set_property action via devtools request', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');

    const note = plugin.addTestRem('runtime_property_note', 'Tagged note');
    const tagRem = plugin.addTestRem('runtime_property_tag', 'Runtime Tag');
    const propertyRem = plugin.addTestRem('runtime_property_id', 'Use Context');
    propertyRem.setIsPropertyMock(true);
    propertyRem.setPropertyTypeMock('text');
    await propertyRem.setParent(tagRem as never);

    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const resultPromise = new Promise<DevToolsResultDetail>((resolve) => {
      window.addEventListener(
        DEVTOOLS_RESULT_EVENT,
        (event) => resolve((event as CustomEvent<DevToolsResultDetail>).detail),
        { once: true }
      );
    });

    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-set-property',
          action: 'set_property',
          payload: {
            remId: 'runtime_property_note',
            tagRemId: 'runtime_property_tag',
            propertyRemId: 'runtime_property_id',
            value: { kind: 'text', text: 'People' },
          },
        },
      })
    );

    const result = await resultPromise;
    const snapshot = runtime.getSnapshot();

    expect(result.ok).toBe(true);
    expect(result.action).toBe('set_property');
    expect(result.result).toMatchObject({
      remId: 'runtime_property_note',
      tagRemId: 'runtime_property_tag',
      propertyRemId: 'runtime_property_id',
      valueKind: 'text',
    });
    expect(note.getTags()).toContain('runtime_property_tag');
    expect(await note.getTagPropertyValue('runtime_property_id')).toEqual(['People']);
    expect(snapshot.stats.updated).toBe(1);
    expect(snapshot.history[0]?.action).toBe('update');
    expect(snapshot.history[0]?.titles).toContain('Property updated');
  });

  it('handles set_document_status action via devtools request', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    const rem = plugin.addTestRem('runtime_doc_status', 'Runtime concept');
    rem.type = RemType.CONCEPT;

    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const resultPromise = new Promise<DevToolsResultDetail>((resolve) => {
      window.addEventListener(
        DEVTOOLS_RESULT_EVENT,
        (event) => resolve((event as CustomEvent<DevToolsResultDetail>).detail),
        { once: true }
      );
    });

    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-set-document-status',
          action: 'set_document_status',
          payload: {
            remId: 'runtime_doc_status',
            isDocument: true,
            dryRun: false,
            expectedOldRemType: 'concept',
          },
        },
      })
    );

    const result = await resultPromise;
    const snapshot = runtime.getSnapshot();

    expect(result.ok).toBe(true);
    expect(result.action).toBe('set_document_status');
    expect(result.result).toMatchObject({ remId: 'runtime_doc_status', newRemType: 'document' });
    expect(await rem.isDocument()).toBe(true);
    expect(snapshot.stats.updated).toBe(1);
    expect(snapshot.history[0]?.action).toBe('update');
    expect(snapshot.history[0]?.titles).toContain('Document status updated: Runtime concept');
  });

  it('publishes runtime snapshots over the UI bridge while no widget is mounted', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    await plugin.storage.setSession(BRIDGE_UI_COMMAND_STORAGE_KEY, {
      source: 'widget',
      id: 'cmd-request',
      timestamp: Date.now(),
      kind: 'request_snapshot',
    });
    await wait(10);

    const latestSnapshot = await plugin.storage.getSession(BRIDGE_UI_SNAPSHOT_STORAGE_KEY);
    expect(isSerializedBridgeRuntimeSnapshot(latestSnapshot)).toBe(true);
    if (!isSerializedBridgeRuntimeSnapshot(latestSnapshot)) {
      throw new Error('expected serialized bridge runtime snapshot');
    }
    expect(latestSnapshot.status).toBe('connected');
    expect(latestSnapshot.installMode).toBe('marketplace');
    expect(
      latestSnapshot.logs.some((entry) => entry.message.includes('RemAdapter initialized'))
    ).toBe(true);
  });

  it('stores companion identity from companion_info messages', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    MockWebSocket.instances.at(-1)?.simulateMessage({
      type: 'companion_info',
      kind: 'mcp-server',
      version: TEST_COMPANION_VERSION,
    });
    await wait(10);

    const snapshot = runtime.getSnapshot();
    expect(snapshot.companion).toEqual({
      kind: 'mcp-server',
      version: TEST_COMPANION_VERSION,
    });
    expect(
      snapshot.logs.some((entry) =>
        entry.message.includes(`Companion ready: MCP server v${TEST_COMPANION_VERSION}`)
      )
    ).toBe(true);
  });

  it('nudges reconnect on window focus while disconnected', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const firstSocket = MockWebSocket.instances.at(-1);
    expect(firstSocket).toBeDefined();
    firstSocket!.close(1006, 'Connection lost');

    const instancesBeforeFocus = MockWebSocket.instances.length;
    window.dispatchEvent(new Event('focus'));
    await wait(10);

    const snapshot = runtime.getSnapshot();
    expect(MockWebSocket.instances.length).toBeGreaterThan(instancesBeforeFocus);
    expect(snapshot.lastDisconnectReason).toContain('1006');
    expect(
      snapshot.logs.some((entry) => entry.message.includes('Reconnect nudged: window focus'))
    ).toBe(true);
  });

  it('handles reconnect commands from the UI bridge', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const instancesBeforeReconnect = MockWebSocket.instances.length;

    await plugin.storage.setSession(BRIDGE_UI_COMMAND_STORAGE_KEY, {
      source: 'widget',
      id: 'cmd-reconnect',
      timestamp: Date.now(),
      kind: 'reconnect',
      reason: 'sidebar button',
    });
    await wait(10);

    const snapshot = runtime.getSnapshot();
    expect(MockWebSocket.instances.length).toBeGreaterThan(instancesBeforeReconnect);
    expect(
      snapshot.logs.some((entry) =>
        entry.message.includes('Manual reconnection requested (sidebar button)')
      )
    ).toBe(true);
  });

  it('handles automatic nudge commands from the UI bridge', async () => {
    vi.useFakeTimers();
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await vi.runOnlyPendingTimersAsync();

    MockWebSocket.mode = 'close';
    MockWebSocket.instances.at(-1)?.close(1006, 'Connection lost');
    await vi.advanceTimersByTimeAsync(0);

    const instancesBeforeNudge = MockWebSocket.instances.length;

    await plugin.storage.setSession(BRIDGE_UI_COMMAND_STORAGE_KEY, {
      source: 'widget',
      id: 'cmd-nudge',
      timestamp: Date.now(),
      kind: 'nudge_reconnect',
      reason: 'bridge panel opened',
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(MockWebSocket.instances.length).toBeGreaterThan(instancesBeforeNudge);
    expect(
      runtime
        .getSnapshot()
        .logs.some((entry) => entry.message.includes('Auto reconnect nudged (bridge panel opened)'))
    ).toBe(true);
  });

  it('nudges reconnect on RemNote activity with a cooldown while disconnected', async () => {
    vi.useFakeTimers();
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await vi.runOnlyPendingTimersAsync();

    MockWebSocket.mode = 'close';
    MockWebSocket.instances.at(-1)?.close(1006, 'Connection lost');
    await vi.advanceTimersByTimeAsync(0);

    const instancesBeforeFirstNudge = MockWebSocket.instances.length;
    plugin.emitEvent(WindowEvents.FocusedPaneChange, {});
    await vi.advanceTimersByTimeAsync(0);
    expect(MockWebSocket.instances.length).toBeGreaterThan(instancesBeforeFirstNudge);

    const instancesAfterFirstNudge = MockWebSocket.instances.length;
    plugin.emitEvent(FocusEvents.FocusedRemChange, {});
    plugin.emitEvent(SidebarEvents.ClickSidebarItem, {});
    await vi.advanceTimersByTimeAsync(0);
    expect(MockWebSocket.instances.length).toBe(instancesAfterFirstNudge);

    await vi.advanceTimersByTimeAsync(15_000);
    plugin.emitEvent(SidebarEvents.ClickSidebarItem, {});
    await vi.advanceTimersByTimeAsync(0);
    expect(MockWebSocket.instances.length).toBeGreaterThan(instancesAfterFirstNudge);

    const snapshot = runtime.getSnapshot();
    expect(
      snapshot.logs.some((entry) =>
        entry.message.includes('Auto reconnect nudge suppressed during cooldown')
      )
    ).toBe(true);
  });

  it('restarts burst retries from standby when RemNote activity wakes the bridge', async () => {
    vi.useFakeTimers();
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await vi.runOnlyPendingTimersAsync();

    MockWebSocket.mode = 'close';
    MockWebSocket.instances.at(-1)?.close(1006, 'Connection lost');

    for (let attempt = 0; attempt < 20; attempt++) {
      await vi.runOnlyPendingTimersAsync();
      if (runtime.getSnapshot().retryPhase === 'standby') {
        break;
      }
    }

    expect(runtime.getSnapshot().retryPhase).toBe('standby');

    plugin.emitEvent(WindowEvents.FocusedPaneChange, {});
    await vi.runOnlyPendingTimersAsync();

    const snapshot = runtime.getSnapshot();
    expect(snapshot.retryPhase).toBe('burst');
    expect(snapshot.reconnectAttempts).toBe(1);
    expect(snapshot.nextRetryAt).toBeDefined();
    expect(
      snapshot.logs.some((entry) =>
        entry.message.includes('Resuming faster retries from standby (focused pane changed)')
      )
    ).toBe(true);
  });

  it('recreates the websocket client when the wsUrl setting changes', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    runtime.updateSettings({ wsUrl: 'ws://127.0.0.1:3777' });
    await wait(10);

    const snapshot = runtime.getSnapshot();
    expect(snapshot.wsUrl).toBe('ws://127.0.0.1:3777');
    expect(MockWebSocket.instances.at(-1)?.url).toBe('ws://127.0.0.1:3777');
  });

  it('limits history to MAX_HISTORY entries and generates unique incremental IDs', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    // Generate more than MAX_HISTORY entries
    const count = MAX_HISTORY + 5;
    for (let i = 0; i < count; i++) {
      window.dispatchEvent(
        new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
          detail: {
            id: `cmd-${i}`,
            action: 'create_note',
            payload: { title: `Note ${i}` },
          },
        })
      );
      await wait(1); // Small delay to allow async ops if needed, though here it's event-based
    }

    const snapshot = runtime.getSnapshot();
    expect(snapshot.history.length).toBe(MAX_HISTORY);

    // The IDs should be h-1, h-2, ... h-15
    // But since it's a stack (prepend), the first entry should be h-15
    expect(snapshot.history[0].id).toBe(`h-${count}`);
    expect(snapshot.history[MAX_HISTORY - 1].id).toBe(`h-${count - MAX_HISTORY + 1}`);

    // Verify ordering: newest first
    expect(snapshot.history[0].titles[0]).toBe(`Note ${count - 1}`);
  });

  it('sanitizes null/invalid parentRemId and cursor values to undefined for search', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const searchSpy = vi.spyOn(RemAdapter.prototype, 'search');

    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-search-sanitize',
          action: 'search',
          payload: {
            query: 'test query',
            parentRemId: null,
            cursor: null,
          },
        },
      })
    );

    await wait(10);

    expect(searchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        query: 'test query',
        parentRemId: undefined,
        cursor: undefined,
      })
    );

    searchSpy.mockRestore();
  });

  it('dispatches get_daily_doc payload to adapter.getDailyDoc and records read history', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const dailySpy = vi.spyOn(RemAdapter.prototype, 'getDailyDoc').mockResolvedValue({
      date: '2026-12-21',
      remId: 'daily-1',
      title: 'December 21st, 2026',
      headline: 'December 21st, 2026',
      remType: 'dailyDocument',
    });

    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-get-daily-doc',
          action: 'get_daily_doc',
          payload: {
            date: '2026-12-21',
            depth: 2,
            contentMode: 'structured',
            childLimit: 50,
            maxContentLength: 5000,
            ancestorDepth: 1,
            view: 'full',
            includeMediaMetadata: true,
          },
        },
      })
    );

    await wait(10);

    expect(dailySpy).toHaveBeenCalledWith({
      date: '2026-12-21',
      depth: 2,
      contentMode: 'structured',
      childLimit: 50,
      maxContentLength: 5000,
      ancestorDepth: 1,
      view: 'full',
      includeMediaMetadata: true,
    });

    const snapshot = runtime.getSnapshot();
    expect(snapshot.history[0].action).toBe('read');
    expect(snapshot.history[0].remIds).toEqual(['daily-1']);

    dailySpy.mockRestore();
  });

  it('dispatches create_multiple_choice payload to adapter.createMultipleChoice and records stats/history', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const mcqSpy = vi.spyOn(RemAdapter.prototype, 'createMultipleChoice').mockResolvedValue({
      questionRemId: 'mcq-q-1',
      title: 'Which is prime?',
      optionRemIds: ['mcq-o-1', 'mcq-o-2'],
      correctOptionId: 'mcq-o-1',
      correctOptionText: '2',
      tagRemIds: ['tag-1'],
    });

    window.dispatchEvent(
      new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
        detail: {
          id: 'devtools-create-mcq',
          action: 'create_multiple_choice',
          payload: {
            question: 'Which is prime?',
            options: [{ text: '4' }, { text: '2', rationale: 'Smallest prime' }],
            correctOption: '2',
            parentRemId: 'parent-1',
            tagRemIds: ['tag-1'],
            explanation: '2 is the only even prime.',
            frontCardHint: 'Think smallest prime',
          },
        },
      })
    );

    await wait(10);

    expect(mcqSpy).toHaveBeenCalledWith({
      question: 'Which is prime?',
      options: [{ text: '4' }, { text: '2', rationale: 'Smallest prime' }],
      correctOption: '2',
      parentRemId: 'parent-1',
      tagRemIds: ['tag-1'],
      explanation: '2 is the only even prime.',
      frontCardHint: 'Think smallest prime',
    });

    const snapshot = runtime.getSnapshot();
    expect(snapshot.stats.created).toBe(1);
    expect(snapshot.history[0].action).toBe('create');
    expect(snapshot.history[0].remIds).toEqual(['mcq-q-1']);

    mcqSpy.mockRestore();
  });

  it('forwards schemaOnly on read_table and literal on set_property', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const readTableSpy = vi.spyOn(RemAdapter.prototype, 'readTable').mockResolvedValue({
      tableId: 'tbl-1',
      tableName: 'T',
      schemaOnly: true,
      columns: [],
      rows: [],
      totalRows: 0,
      rowsReturned: 0,
    });
    const setPropSpy = vi.spyOn(RemAdapter.prototype, 'setProperty').mockResolvedValue({
      remId: 'r1',
      tagRemId: 't1',
      propertyRemId: 'p1',
      valueKind: 'text',
    });

    try {
      window.dispatchEvent(
        new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
          detail: {
            id: 'devtools-read-table-schema',
            action: 'read_table',
            payload: { tableRemId: 'tbl-1', schemaOnly: true },
          },
        })
      );
      window.dispatchEvent(
        new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
          detail: {
            id: 'devtools-set-prop-literal',
            action: 'set_property',
            payload: {
              remId: 'r1',
              tagRemId: 't1',
              propertyRemId: 'p1',
              value: { kind: 'text', text: '______', literal: true },
            },
          },
        })
      );
      await wait(20);

      expect(readTableSpy).toHaveBeenCalledWith(
        expect.objectContaining({ tableRemId: 'tbl-1', schemaOnly: true })
      );
      expect(setPropSpy).toHaveBeenCalledWith({
        remId: 'r1',
        tagRemId: 't1',
        propertyRemId: 'p1',
        value: { kind: 'text', text: '______', literal: true },
      });
    } finally {
      readTableSpy.mockRestore();
      setPropSpy.mockRestore();
    }
  });

  it('dispatches get_referencing_rems payload fields through the runtime', async () => {
    plugin.setTestSetting(SETTING_WS_URL, 'ws://127.0.0.1:3002');
    runtime = await initializeBridgeRuntime(plugin as unknown as never);
    await wait(10);

    const refSpy = vi.spyOn(RemAdapter.prototype, 'getReferencingRems').mockResolvedValue({
      remId: 'c1',
      targetTitle: 'Inflation',
      totalRaw: 1,
      totalUnique: 1,
      totalCount: 1,
      offset: 0,
      limit: 25,
      hasMore: false,
      results: [],
    });

    try {
      window.dispatchEvent(
        new CustomEvent(DEVTOOLS_EXECUTE_EVENT, {
          detail: {
            id: 'devtools-get-referencing-rems',
            action: 'get_referencing_rems',
            payload: {
              remId: 'c1',
              tagRemId: 't1',
              parentRemId: 'p1',
              includeParentTagged: false,
              limit: 25,
              offset: 5,
              view: 'full',
            },
          },
        })
      );
      await wait(20);

      expect(refSpy).toHaveBeenCalledWith({
        remId: 'c1',
        tagRemId: 't1',
        parentRemId: 'p1',
        includeParentTagged: false,
        limit: 25,
        offset: 5,
        view: 'full',
      });
    } finally {
      refSpy.mockRestore();
    }
  });
});
