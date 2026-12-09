<script lang="ts">
  import { AutoComplete, Cascader, Select, TreeSelect } from '@woodger/antd';

  const query = new URLSearchParams(globalThis.location?.search);
  const component = query.get('component');
  const cancel = query.get('cancel') === 'true';
  const textarea = query.get('textarea') === 'true';
  const events = $state<string[][]>([]);

  /** Reports the current search without adopting it as controlled state. */
  function search(text: string) {
    events.push(['search', text]);
  }

  /** Observes the browser text while keeping it as one query. */
  function tokenize(text: string) {
    if (text) events.push(['tokenize', text]);
    return [text];
  }

  /** Cancels the paste at the ancestor after the input has received the event. */
  function paste(event: ClipboardEvent) {
    events.push(['paste', event.clipboardData?.getData('text') ?? '']);
    if (cancel) event.preventDefault();
  }

  const shared = {
    'aria-label': 'Clipboard query', virtual: false, transitionName: '', tokenSeparators: tokenize,
    onChange: () => { events.push(['change']); }
  };
  const options = [{ value: 'leaf', label: 'Leaf' }];
</script>

<section id="select-paste-cancellation-fixture" onpaste={paste}>
  {#if component === 'select'}
    <Select {...shared} mode="multiple" {options}
      showSearch={{ onSearch: search, filterOption: false }} />
  {:else if component === 'cascader'}
    <Cascader {...shared} multiple {options}
      showSearch={{ onSearch: search, filter: () => true }} />
  {:else if component === 'tree-select'}
    <TreeSelect {...shared} multiple treeData={[{ value: 'leaf', title: 'Leaf' }]}
      showSearch={{ onSearch: search, filterTreeNode: false }} />
  {:else}
    <AutoComplete {...shared} {options}
      components={textarea ? { input: 'textarea' } : undefined}
      onChange={text => { events.push(['change', text ?? '']); }}
      showSearch={{ onSearch: search, filterOption: false }} />
  {/if}
  <output id="select-paste-events">{JSON.stringify(events)}</output>
</section>
