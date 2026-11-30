<script lang="ts">
  import { AutoComplete, Cascader, Select, type CascaderValue } from '@woodger/antd';

  const query = new URLSearchParams(globalThis.location?.search);
  let { family = query.get('family') ?? 'select' }: { family?: string } = $props();
  const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
  const suggestions = [{ value: 'Alpha' }, { value: 'Beta' }];
  let regionPaths = $state<CascaderValue<true, string>>([['a'], ['b']]);
  let tagValues = $state(['a', 'b']);
  let text = $state('Alpha');
  let choiceTransitionName = $state('audit-choice-first');
  let changes = $state<unknown[]>([]);

  /** Exposes the local name seen by the semantic callback without adding a motion class. */
  function choiceClass(name: string | undefined) {
    if (name === 'audit-choice-first') return 'choice-seen-first';
    if (name === 'audit-choice-next') return 'choice-seen-next';
    return 'choice-unseen';
  }

  /** Changes owner values while retaining the mounted controls. */
  function toggleValues(restore: boolean) {
    regionPaths = restore ? [['a'], ['b']] : [['a']];
    tagValues = restore ? ['a', 'b'] : ['a'];
    text = restore ? 'Alpha' : 'Beta';
  }
</script>

<section id="choice-transition-fixture">
  {#if family === 'cascader'}
    <Cascader {options} {choiceTransitionName} multiple showSearch value={regionPaths}
      aria-label="Choice transition" classNames={({ props }) => ({
        root: choiceClass(props.choiceTransitionName)
      })}
      onChange={next => {
        regionPaths = next;
        changes.push(next);
      }} />
  {:else if family === 'select'}
    <Select {options} {choiceTransitionName} mode="multiple" showSearch value={tagValues}
      aria-label="Choice transition" classNames={({ props }) => ({
        root: choiceClass(props.choiceTransitionName)
      })}
      onChange={next => {
        tagValues = next ?? [];
        changes.push(next);
      }} />
  {:else}
    <AutoComplete options={suggestions} {choiceTransitionName} value={text}
      aria-label="Choice transition" classNames={({ props }) => ({
        root: choiceClass(props.choiceTransitionName)
      })}
      onChange={next => {
        text = next ?? '';
        changes.push(next);
      }} />
  {/if}

  <button type="button" onclick={() => { choiceTransitionName = 'audit-choice-next'; }}>
    Rename choice motion
  </button>
  <button type="button" onclick={() => toggleValues(false)}>Edit choices</button>
  <button type="button" onclick={() => toggleValues(true)}>Restore choices</button>
  <output id="choice-transition-changes">{JSON.stringify(changes)}</output>
</section>
