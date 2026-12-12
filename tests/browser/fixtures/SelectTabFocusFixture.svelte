<script lang="ts">
  import { ConfigProvider, Select, type SelectOption } from '@woodger/antd';
  import { optionsForTab, tabCases, type SelectTabCase, type SelectTabProfile }
    from '../select/select-tab-focus-driver';

  let { profile }: { profile: SelectTabProfile } = $props();
  type Value = string | number;
  const Field = Select<Value, 'multiple' | 'tags' | undefined, SelectOption<Value>>;
  const settings: SelectTabCase = $derived(tabCases[profile]);
  const options = $derived(optionsForTab(settings));
  let events = $state<unknown[][]>([]);

  /** Captures the default action visible at each hook before moving focus into the popup. */
  function onKey(event: KeyboardEvent, hook: 'input' | 'root') {
    if (event.key !== 'Tab') return;
    if (settings.cancel === hook) event.preventDefault();
    if (hook === 'input' && settings.cancel === 'stop') {
      event.preventDefault();
      event.stopPropagation();
    }
    events.push([hook, event.shiftKey, event.defaultPrevented]);
    if (hook === 'root' && settings.footer) {
      event.preventDefault();
      document.getElementById('footer')?.focus();
    }
  }
</script>

{#snippet footer()}<button type="button" id="footer">Footer</button>{/snippet}
<button type="button" id="before">Before</button>
<ConfigProvider theme={{ token: { motion: false } }}>
  <Field id="editor" defaultOpen autoFocus virtual={false} transitionName=""
    open={settings.keepOpen} mode={settings.mode} defaultActiveFirstOption={settings.active}
    style={{ width: 260 }} {options}
    components={settings.customInput ? { input: 'textarea' } : undefined}
    popupRender={settings.footer ? () => footer : undefined}
    showSearch={{ onSearch: query => events.push(['search', query]) }}
    onInputKeyDown={event => onKey(event, 'input')}
    onKeyDown={event => onKey(event, 'root')}
    onOpenChange={open => events.push(['open', open])}
    onChange={value => events.push(['change', value])}
    onSelect={(value, option) => events.push(['select', value, option?.label])}
    onDeselect={(value, option) => events.push(['deselect', value, option?.label])}
    onBlur={() => events.push(['blur'])} />
</ConfigProvider>
<button type="button" id="after">After</button>
<button type="button" id="next">Next</button>
<output id="events">{JSON.stringify(events)}</output>
