<script lang="ts">
  import { Cascader, ConfigProvider, TreeSelect, enUS, type RenderEmptyContent } from '@woodger/antd';

  let { profile = new URLSearchParams(globalThis.location?.search).get('profile') ?? 'default',
    calls = new Set<string>() }: { profile?: string; calls?: Set<string>; } = $props();
  let updated = $state(false);
  let reportedCalls = $state<string[]>([]);
  let events = $state<unknown[][]>([]);
  const items = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
    { value: 'locked', label: 'Locked', disabled: true }
  ];
  const values = items.map(item => item.value);
  const paths = values.map(value => [value]);
  const treeData = items.map(item => ({ ...item, title: item.label }));
  const theme = { token: { motion: false } };
  const cascaderConfig = $derived({
    removeIcon: profile === 'default' ? undefined : producer('provider', 'Inherited')
  });
  const fieldSettings = $derived({
    multiple: true as const,
    showSearch: true,
    classNames: { itemRemove: 'probe-remove' },
    maxTagCount: profile === 'capped' ? 1 : undefined,
    disabled: profile === 'disabled',
    tagRender: profile === 'custom' ? custom : undefined
  });

  /** Records the arguments without creating a reactive dependency on the report. */
  function producer(owner: string, result: RenderEmptyContent) {
    return {
      render(...args: [undefined]) {
        calls.add(JSON.stringify([owner, args.length, args[0] === undefined]));
        return result;
      }
    };
  }

  /** Supplies the same local input for both controls, with separate producer identities. */
  function localIcon(owner: string) {
    switch (profile) {
      case 'default':
      case 'provider': return undefined;
      case 'null-value': return null;
      case 'undefined-result': return producer(owner, undefined);
      case 'null-result': return producer(owner, null);
      case 'false-result': return producer(owner, false);
      case 'zero-result': return producer(owner, 0);
      case 'authored': return authored;
      default: return producer(owner, updated ? 'Updated' : 'Local');
    }
  }

  /** Records the selection after a removal in each component. */
  function note(owner: string, value: unknown) {
    events = [...events, [owner, value]];
  }
</script>

{#snippet authored()}<i data-path-remove-authored>Authored</i>{/snippet}
{#snippet custom()}<span data-path-custom>Custom</span>{/snippet}

<section id="path-remove-icons-fixture">
  <ConfigProvider {theme} locale={enUS} cascader={cascaderConfig}>
    <div style:display="flex" style:gap="24px">
      <div data-path-owner="cascader" style:width="360px">
        <Cascader {...fieldSettings} options={items} defaultValue={paths}
          removeIcon={localIcon('cascader')} onChange={value => note('cascader', value)} />
      </div>
      <div data-path-owner="tree-select" style:width="360px">
        <TreeSelect {...fieldSettings} {treeData} defaultValue={values}
          removeIcon={localIcon('tree-select')} onChange={value => note('tree-select', value)} />
      </div>
    </div>
  </ConfigProvider>
  <button type="button" onclick={() => { updated = true; }}>Update icons</button>
  <button type="button" onclick={() => { reportedCalls = [...calls].sort(); }}>Read calls</button>
  <output data-path-events>{JSON.stringify(events)}</output>
  <output data-path-calls>{JSON.stringify(reportedCalls)}</output>
</section>
