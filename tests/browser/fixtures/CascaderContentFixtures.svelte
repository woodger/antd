<script lang="ts">
  import {
    Cascader, ConfigProvider, CascaderPanel, type CascaderContent, type CascaderOption,
    type CascaderPath
  } from '@woodger/antd';
  import type { Snippet } from 'svelte';

  type Path = CascaderPath<string | number>;
  interface Destination extends CascaderOption {
    code: string | number;
    name: CascaderContent;
    branches?: readonly Destination[];
  }

  let { mode, initialOpen = false, initialSearch }: {
    mode: 'single' | 'multiple' | 'panel';
    initialOpen?: boolean;
    initialSearch?: string;
  } = $props();
  let phase = $state(0);
  let single = $state.raw<Path>();
  let multiple = $state.raw<readonly Path[]>([[0, 'east'], ['solo']]);
  let ledger = $state.raw<unknown[][]>([]);
  const direction = $derived(mode === 'single' ? 'ltr' : 'rtl');
  const theme = { token: { motion: false } };
  const fieldNames = { value: 'code', label: 'name', children: 'branches' } as const;
  const options: readonly Destination[] = [
    {
      code: 0, name: ['NorthScope ', [region, ' ', null, 0]], branches: [
        { code: 'east', name: 'East' },
        { code: 'bay', name: ['Bay ', [dock, ' ', 0]] }
      ]
    },
    { code: 'solo', name: ['Solo ', [hub, ' ', 0]] },
    { code: 'remote', name: 'Remote', isLeaf: false }
  ];
  const cascader = { expandIcon: icon('Expand', expand), suffixIcon: icon('Suffix', suffix) };
  const common = {
    options, fieldNames, class: 'probe-control',
    loadingIcon: icon('Loading', pending), notFoundContent: icon('No results', empty),
    loadData, onChange: changePath
  };
  const trigger = {
    'aria-label': 'Destination', style: { width: 380 },
    styles: { item: 'display:inline-flex!important', placeholder: 'display:inline-flex!important' },
    prefix: icon('Region', prefix), placeholder: icon('Pick', placeholder),
    allowClear: { clearIcon: icon('Clear', clear) },
    onOpenChange: (open: boolean) => log('open', open), onClear: () => log('clear')
  };

  /** Nests authored markup with invisible values and a visible zero. */
  function icon(text: string, content: Snippet): CascaderContent {
    return [text + ' ', [content, ' ', false, 0]];
  }

  /** Records ordered notifications after each pointer or keyboard action. */
  function log(...event: unknown[]) {
    ledger = [...ledger, event];
  }

  /** Checks the original option and label references at every segment of the path. */
  function samePath(path: Path, received: (Destination | undefined)[] | undefined) {
    let level = options;
    return received?.length === path.length && path.every((key, index) => {
      const original = level.find(option => option.code === key);
      const option = received[index];
      level = original?.branches ?? [];
      return original === option && original?.name === option?.name;
    });
  }

  /** Accepts a single selection after checking the raw field values. */
  function changePath(path: Path | undefined, selected: (Destination | undefined)[] | undefined) {
    log('change', path ?? null, path ? samePath(path, selected) : selected === undefined);
    single = path;
  }

  /** Accepts a multiple selection while checking the path order and the raw options. */
  function changePaths(paths: readonly Path[], selected: (Destination | undefined)[][]) {
    log('change', paths, paths.every((path, index) => samePath(path, selected[index])));
    multiple = paths;
  }

  /** Leaves the lazy branch pending so its loading content stays observable. */
  function loadData(nodes: Destination[]) {
    const received = nodes.map(node => node.code);
    log('load', received, nodes[0] === options[2]);
  }
</script>

{#snippet region()}<b data-part="region">{phase ? 'Updated' : 'BadgeOnly'}</b>{/snippet}
{#snippet dock()}<em data-part="bay">Dock</em>{/snippet}
{#snippet hub()}<strong data-part="hub">Hub</strong>{/snippet}
{#snippet mark(part: string)}<b data-part={part}>Mark</b>{/snippet}
{#snippet expand()}{@render mark('expand')}{/snippet}
{#snippet suffix()}{@render mark('suffix')}{/snippet}
{#snippet pending()}{@render mark('loading')}{/snippet}
{#snippet empty()}{@render mark('empty')}{/snippet}
{#snippet prefix()}{@render mark('prefix')}{/snippet}
{#snippet placeholder()}{@render mark('placeholder')}{/snippet}
{#snippet clear()}{@render mark('clear')}{/snippet}
{#snippet searchIcon()}{@render mark('search')}{/snippet}
{#snippet remove()}{@render mark('remove')}{/snippet}
{#snippet rest()}{@render mark('rest')}{/snippet}

<ConfigProvider {direction} {theme} {cascader}>
  <form id="probe-form" onsubmit={event => event.preventDefault()}>
    <button type="button" id="probe-rename" onclick={() => { phase = 1; }}>Rename region</button>
    {#if mode === 'panel'}
      <CascaderPanel {...common} value={single} />
    {:else if mode === 'multiple'}
      <Cascader {...common} {...trigger} multiple value={multiple} maxTagCount={1}
        maxTagPlaceholder={icon('More', rest)} removeIcon={icon('Remove', remove)}
        onChange={changePaths} />
    {:else}
      <Cascader {...common} {...trigger} value={single} defaultOpen={initialOpen}
        showSearch={{ searchValue: initialSearch, searchIcon: icon('Search', searchIcon),
          onSearch: query => log('search', query) }} />
    {/if}
  </form>
</ConfigProvider>
<output id="probe-cascader-events">{JSON.stringify(ledger)}</output>
