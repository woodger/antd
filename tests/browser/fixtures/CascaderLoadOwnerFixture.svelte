<script lang="ts">
  import { Cascader, ConfigProvider } from '@woodger/antd';
  import { flushSync } from 'svelte';
  import type { CascaderLoadOwnerCase } from '../cascader/cascader-load-owner-driver';

  let { sample }: { sample: CascaderLoadOwnerCase } = $props();
  const theme = { token: { motion: false } };
  let revision = $state(0);
  let mounted = $state(true);
  let events = $state<unknown[][]>([]);
  let settings = $derived(revision === 0 ? sample.initial : sample.committed);
  let options = $derived(revision > 0 && sample.remove === 'option'
    ? [{ value: 'other', label: 'Another option', marker: revision }]
    : [{ value: 'lazy', label: 'Lazy branch', marker: revision, isLeaf: false, ...settings.option }]);
  const onChange = $derived(trackChange(revision));
  const onOpenChange = $derived(trackOpening(revision));

  /** Identifies the option payload while preserving single and multiple path shapes. */
  function markers(value: unknown): unknown {
    if (Array.isArray(value)) {
      return value.map(markers);
    }
    return value && typeof value === 'object' ? Reflect.get(value, 'marker') : null;
  }

  /** Commits the owner update before the option click can continue with selection. */
  function loadData(path: object[]) {
    events.push(['load', markers(path)]);
    flushSync(() => {
      revision = 1;
      if (sample.remove === 'field') {
        mounted = false;
      }
    });
    if (sample.remove === 'committed-field') {
      flushSync(() => { mounted = false; });
    }
  }

  /** Records the revision of the change handler and the selected option objects. */
  function trackChange(owner: number) {
    return (value: unknown, path: unknown) => {
      events.push(['change', owner, value, markers(path)]);
    };
  }

  /** Records the revision of the owner that receives each popup request. */
  function trackOpening(owner: number) {
    return (open: boolean) => {
      events.push(['open', owner, open]);
    };
  }
</script>

<ConfigProvider {theme}>
  {#if mounted}
    <Cascader id="cascader-load-owner" class="load-owner-trigger" style="width:280px;"
      placeholder="Choose branch" {options} {loadData} {onChange} {onOpenChange}
      multiple={settings.multiple ?? false} changeOnSelect={settings.changeOnSelect ?? false}
      disabled={settings.disabled ?? false} />
  {/if}
</ConfigProvider>
<output id="cascader-load-owner-events" hidden>{JSON.stringify(events)}</output>
