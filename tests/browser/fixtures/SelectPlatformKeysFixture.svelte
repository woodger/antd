<script lang="ts">
  import { AutoComplete, ConfigProvider, Select } from '@woodger/antd';
  import { platformKeyOptions, type PlatformKeyEvent } from '../select/select-platform-keys-driver';

  const query = new URLSearchParams(location.search);
  const field = query.get('field') ?? 'select';
  const customEditor = field.includes('-custom');
  const components = customEditor ? { input: 'input' as const } : undefined;
  const popupRender = field.endsWith('-popup') ? () => 'Replacement' : undefined;
  const theme = { token: { motion: false } };
  let events = $state<PlatformKeyEvent[]>([]);

  /** Captures the editor and root phases separately, including user-stopped Escape. */
  function recordKey(phase: 'input' | 'down' | 'up', event: KeyboardEvent) {
    if (event.key === 'Escape') {
      const editor = document.getElementById('platform-editor');
      const root = editor?.closest('.ant-select');
      const target = event.currentTarget === editor ? 'editor'
        : event.currentTarget === root ? 'root' : 'other';
      events.push([phase, 'Escape', event.defaultPrevented, target]);
      if (phase === 'input' && window.stopChoiceEscape) event.stopPropagation();
    }
    else if (event.key === 'n' || event.key === 'p') {
      events.push([phase, event.key, event.defaultPrevented]);
    }
  }

  const fieldProps = {
    id: 'platform-editor',
    options: platformKeyOptions,
    style: { width: 240 },
    virtual: false,
    defaultActiveFirstOption: !customEditor,
    popupRender,
    onInputKeyDown: (event: KeyboardEvent) => recordKey('input', event),
    onKeyDown: (event: KeyboardEvent) => recordKey('down', event),
    onKeyUp: (event: KeyboardEvent) => recordKey('up', event),
    onActive: (value: string | null) => { events.push(['active', value]); },
    onSelect: (value: string) => { events.push(['select', value]); },
    onChange: (value: string | undefined) => { events.push(['change', value]); },
    onOpenChange: (open: boolean) => { events.push(['open', open]); }
  };
</script>

<section id="select-platform-keys-fixture">
  <ConfigProvider {theme}>
    {#if field.startsWith('complete')}
      <AutoComplete {...fieldProps} {components} backfill />
    {:else}
      <Select {...fieldProps} {components} showSearch />
    {/if}
  </ConfigProvider>
  <output id="platform-events" hidden>{JSON.stringify(events)}</output>
</section>
