<script lang="ts">
  import { Cascader, ConfigProvider, type CascaderPath, type CascaderProps } from '@woodger/antd';
  import {
    searchProducerFields, searchProducerOptions, searchProducerPrefix,
    type SearchPlace, type SearchProducerMode
  } from '../cascader/cascader-search-producer-driver';

  let { mode }: { mode: SearchProducerMode; } = $props();
  const options = searchProducerOptions();
  const theme = { token: { motion: false } };
  const traversal: unknown[][] = [];
  let callbacks = $state.raw<unknown[][]>([]);
  let selected = $state.raw<unknown[][]>([]);
  let showSearch: CascaderProps<SearchPlace, false, 'code'>['showSearch'] = $derived({
    searchValue: 'a', limit: 1, filter,
    sort: mode === 'numeric' ? undefined : sort,
    render: {
      // Rendering is observed through a plain array to keep the producer free of state writes.
      render(query, path, prefix, fields) {
        const leaf = path.at(-1);
        traversal.push(['render', query, leaf?.code, prefix, fields.key, path[0] === options[0]]);
        if (mode === 'numeric') return 0;
        if (mode === 'blank') return 'Rendered ' + leaf?.name;
        return ['Rendered ', [mark, ' ', 0]];
      }
    }
  });
  let optionRender: CascaderProps<SearchPlace, false, 'code'>['optionRender'] = $derived(mode === 'numeric'
    ? undefined : {
      // The original option supplies the key. originNode supplies the computed search label.
      render(option, { originNode }) {
        return mode === 'blank' ? undefined : ['Row ', option.code, ' ', originNode];
      }
    });

  /** Accepts every leaf so the presence of sort determines the traversal boundary. */
  function filter(_query: string, path: SearchPlace[]) {
    traversal.push(['filter', path.at(-1)?.code]);
    return true;
  }

  /** Puts the last path first, after all matching labels have been produced. */
  function sort(first: SearchPlace[], second: SearchPlace[]) {
    traversal.push(['sort']);
    return String(second.at(-1)?.code).localeCompare(String(first.at(-1)?.code));
  }

  /** Confirms that selecting the produced row returns the authored path nodes. */
  function choose(path: CascaderPath | undefined, nodes: (SearchPlace | undefined)[] | undefined) {
    const branch = options[0].branches ?? [];
    selected = [...selected, [path, nodes?.[0] === options[0], branch.some(option => option === nodes?.[1])]];
  }
</script>

{#snippet mark()}<strong data-search-result>Match</strong>{/snippet}

<section style:padding="90px">
  <button type="button" onclick={() => { callbacks = traversal.slice(); }}>Read search callbacks</button>
  <ConfigProvider {theme}>
    <Cascader aria-label="Search producer" style={{ width: 280 }} prefixCls={searchProducerPrefix}
      {options} fieldNames={searchProducerFields} open={true} {showSearch} {optionRender} onChange={choose} />
  </ConfigProvider>
  <output id="search-traversal" hidden>{JSON.stringify(callbacks)}</output>
  <output id="search-selection" hidden>{JSON.stringify(selected)}</output>
</section>
