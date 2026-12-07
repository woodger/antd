<script lang="ts">
  import { Cascader, ConfigProvider, Select, TreeSelect, type CascaderPath, type TreeSelectProps } from '@woodger/antd';
  import { createRawSnippet } from 'svelte';
  import { on } from 'svelte/events';
  import {
    tagProducerMetadata, tagProducerOptions, type TagProducerFamily, type TagProducerProfile
  } from '../select/tag-producer-driver';

  type Producer = Extract<NonNullable<TreeSelectProps['tagRender']>, { render: unknown; }>;
  type Item = Extract<Parameters<Producer['render']>[0], { isMaxTag: false; }>;
  let { family, profile }: { family: TagProducerFamily; profile: TagProducerProfile | 'responsive'; } = $props();
  const theme = { token: { motion: false } };
  const reports: ReturnType<typeof tagProducerMetadata>[] = [];
  let snapshot = $state.raw(reports.slice());
  let events = $state.raw<unknown[][]>([]);
  let values = $state.raw(tagProducerOptions.map(option => option.value));
  let paths = $state.raw<readonly CascaderPath<string>[]>(tagProducerOptions.map(option => [option.value]));
  let options = $derived(tagProducerOptions.map(option => profile === 'disabled' && option.value === 'a'
    ? { ...option, label: 0, disabled: true } : { ...option, disabled: undefined }));
  let selectOptions = $derived(options.map(option => profile === 'rich' && option.value === 'a'
    ? { ...option, label: ['Label ', richLabel] } : option));
  let treeData = $derived(options.map(({ value, label, disabled }) => ({ value, title: label, disabled })));
  const tagRender: Producer = { render: produce };
  const shared = $derived({
    'aria-label': 'Tag producer', classNames: { root: 'tag-producer-control' },
    maxTagCount: profile === 'responsive' ? 'responsive' as const : 1,
    maxTagTextLength: 2, style: { width: profile === 'responsive' ? 175 : 300 },
    maxTagPlaceholder: profile === 'rich' ? restLabel : 0, tagRender
  });

  /** Keeps the combobox focused while the authored button removes the selected item. */
  function removeButton(info: Item) {
    const disabled = info.closable ? '' : ' disabled';
    const html = '<button type="button" aria-label="Remove selected tag" data-produced-tag="item"'
      + disabled + '>Remove </button>';
    return createRawSnippet(() => ({
      /** Supplies the same button markup during SSR and hydration. */
      render: () => html,
      /** Registers listeners on the mounted button, with cleanup for renderer updates. */
      setup(node) {
        const stop = on(node, 'mousedown', event => {
          event.preventDefault();
          event.stopPropagation();
        });
        const close = on(node, 'click', event => info.onClose(event));
        return () => {
          stop();
          close();
        };
      }
    }));
  }

  /** Records the argument before returning the composed or empty tag content. */
  function produce(info: Parameters<Producer['render']>[0]): ReturnType<Producer['render']> {
    reports.push(tagProducerMetadata(info));
    if (profile === 'blank') {
      return info.isMaxTag ? false : undefined;
    }
    const marker = info.isMaxTag ? summary : removeButton(info);
    return [marker, [info.label]];
  }

  /** Applies the controlled scalar selection after recording the public callback. */
  function changeValues(next: string[]) {
    events = [...events, ['change', next]];
    values = next;
  }

  /** Applies the controlled path selection in the same order as scalar selection. */
  function changePaths(next: readonly CascaderPath<string>[]) {
    events = [...events, ['change', next]];
    paths = next;
  }

  /** Preserves the order of removal and change in the event ledger. */
  function deselect(value: string | number) {
    events = [...events, ['deselect', value]];
  }
</script>

{#snippet richLabel()}<em data-rich-tag-label>Authored</em>{/snippet}
{#snippet restLabel()}<i data-rich-tag-label>Omitted paths</i>{/snippet}
{#snippet summary()}<b data-produced-tag="summary">{'More '}</b>{/snippet}
{#snippet title(node: { value: string; title: string | number; })}
  {#if node.value === 'a'}{'Tree '}{@render richLabel()}{' 0'}{:else}{node.title}{/if}
{/snippet}

<section style:padding="80px">
  <button type="button" onclick={() => { snapshot = reports.slice(-12); }}>Read tag arguments</button>
  <ConfigProvider {theme}>
    {#if family === 'select'}
      <Select {...shared} options={selectOptions} mode={profile === 'rich' ? 'tags' : 'multiple'}
        value={values} onChange={changeValues} onDeselect={deselect} />
    {:else if family === 'cascader'}
      <Cascader {...shared} {options} multiple value={paths} onChange={changePaths}
        displayRender={profile === 'rich' ? {
          render: labels => labels[0] === 'Alpha' ? ['Path ', richLabel, ' ', 0] : labels[0]
        } : undefined} />
    {:else}
      <TreeSelect {...shared} {treeData} virtual={false} multiple={profile === 'rich' ? undefined : true}
        treeCheckable={profile === 'rich'} treeTitleRender={profile === 'rich' ? title : undefined}
        value={values} onChange={changeValues} onDeselect={deselect} />
    {/if}
  </ConfigProvider>
  <output id="tag-producer-arguments" hidden>{JSON.stringify(snapshot)}</output>
  <output id="tag-producer-events" hidden>{JSON.stringify(events)}</output>
</section>
