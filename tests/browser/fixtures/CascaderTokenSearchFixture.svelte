<script lang="ts">
  import { Cascader } from '@woodger/antd';
  import { flushSync } from 'svelte';

  let { kind }: { kind: string; } = $props();
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
  let attached = $state(true);
  let events = $state<unknown[][]>([]);
  let splits = $state<string[]>([]);
  const multiple = $derived(kind === 'multiple' || kind === 'capped');
  const tokenSeparators = $derived(kind === 'function' ? split
    : kind.startsWith('paste-') ? ['\r\n', '\n'] : [',']);

  /** Record every input to the splitter, including the closed single-selector reset. */
  function split(input: string) {
    splits.push(input);
    return input.split(',');
  }

  /** The owner can remove the field inside its search callback while dismissal is pending. */
  function search(text: string) {
    events.push(['search', text]);
    if (kind === 'unmount-on-split' && text === '') {
      flushSync(() => { attached = false; });
    }
  }
</script>

{#if attached}
  <Cascader id="token-input" {options} {multiple} {tokenSeparators}
    defaultValue={kind === 'capped' ? [['a']] : undefined}
    maxCount={kind === 'capped' ? 1 : undefined}
    defaultOpen={kind === 'controlled-query'} transitionName=""
    components={kind === 'paste-textarea' ? { input: 'textarea' } : undefined}
    showSearch={{ searchValue: kind === 'controlled-query' ? 'Al' : undefined, onSearch: search }}
    onOpenChange={next => events.push(['open', next])}
    onChange={next => events.push(['change', next ?? null])} />
{/if}
<button id="outside" type="button" style="
  position:fixed;
  top:180px;
  left:380px
">Outside</button>
<output id="token-events">{JSON.stringify(events)}</output>
<output id="token-splits">{JSON.stringify(splits)}</output>
