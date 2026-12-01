<script module lang="ts">
  export interface CascaderSettingsProfile {
    id: string;
    multiple?: boolean;
    selection?: string;
    strategy?: string;
    limit?: string;
    hiddenTags?: boolean;
    preserveQuery?: boolean;
    textarea?: boolean;
    controlled?: boolean;
    nativeLength?: number;
    defaultOpen?: boolean;
    popupStyle?: boolean;
    scrollbar?: boolean | 'optional';
    length?: number;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import { Cascader, ConfigProvider, enUS, type CascaderProps } from '@woodger/antd';

  let { profile }: { profile: CascaderSettingsProfile; } = $props();
  let limit = $state(untrack(() => profile.limit));
  let scrollbar = $state(untrack(() => profile.scrollbar));
  let searchValue = $state('Region 3');
  let rawPopupIndex = $state(3);
  let events = $state<unknown[][]>([]);
  const theme = { token: { motion: false } };
  const regions = Array.from({ length: 30 }, (_, index) => ({
    value: String(index), label: 'Region ' + index
  }));
  const branch = [{
    value: 'north', label: 'North',
    children: [{ value: 'ridge', label: 'Ridge' }, { value: 'valley', label: 'Valley' }]
  }];
  const paths = $derived(profile.selection === 'north' ? [['north']]
    : profile.selection === 'missing' ? [['unlisted']]
      : profile.selection === 'first' ? [['0']] : []);
  const strategy = $derived(profile.strategy === 'SHOW_CHILD' ? Cascader.SHOW_CHILD
    : profile.strategy ? Cascader.SHOW_PARENT : undefined);
  const components = $derived(profile.textarea ? {
    input: profile.nativeLength === undefined
      ? 'textarea' : { element: 'textarea', props: { maxlength: profile.nativeLength } }
  } : undefined);

  /** Records the inherited props in a style slot without forwarding them as attributes. */
  function settingsStyle({ props }: {
    props: Pick<CascaderProps, 'maxCount' | 'maxLength' | 'showScrollBar' | 'popupStyle'>;
  }) {
    const values = [props.maxCount, props.maxLength, props.showScrollBar].map(String);
    const rawPopup = props.popupStyle;
    if (rawPopup && typeof rawPopup === 'object') values.push(String(rawPopup.zIndex));

    return {
      root: { '--settings': values.join('/') },
      ...(profile.popupStyle ? { popup: { root: {
        '--semantic-popup': 'present', padding: '7px', zIndex: 1234
      } } } : {})
    };
  }

  /** Records the published path and option shape in both selection modes. */
  function onChange(value: readonly unknown[] | undefined, selected: readonly unknown[] | undefined) {
    events.push(['change', value ?? null, selected?.length ?? null]);
  }

  const settings = $derived({
    options: profile.selection === 'north' ? branch : regions,
    class: 'settings-probe',
    ...(limit !== undefined ? { maxCount: Number(limit) } : {}),
    ...(profile.length !== undefined ? { maxLength: profile.length } : {}),
    ...(scrollbar !== undefined ? { showScrollBar: scrollbar } : {}),
    ...(profile.popupStyle ? { popupStyle: {
      '--ignored-popup': 'inherited', padding: '31px', zIndex: rawPopupIndex
    } } : {}),
    ...(profile.hiddenTags ? { maxTagCount: 0 } : {}),
    showCheckedStrategy: strategy,
    components,
    defaultOpen: profile.defaultOpen,
    showSearch: {
      ...(profile.controlled ? { searchValue } : {}),
      autoClearSearchValue: !profile.preserveQuery,
      onSearch: (query: string) => events.push(['search', query])
    },
    styles: settingsStyle,
    onClear: () => events.push(['clear']),
    onOpenChange: (next: boolean) => events.push(['open', next]),
    onChange
  });
</script>

<ConfigProvider {theme} locale={enUS}>
  {#if profile.multiple === false}
    <Cascader {...settings} defaultValue={paths[0]} />
  {:else}
    <Cascader {...settings} multiple
      {...profile.controlled ? { value: paths } : { defaultValue: paths }} />
  {/if}
  <button id="settings-raise" type="button" onclick={() => { limit = '2'; }}>Raise limit</button>
  <button id="settings-update" type="button" onclick={() => { searchValue = 'Region 5'; }}>
    Set owner query
  </button>
  <button id="settings-scroll-false" type="button" onclick={() => { scrollbar = false; }}>
    Scrollbar false
  </button>
  <button id="settings-scroll-true" type="button" onclick={() => { scrollbar = true; }}>
    Scrollbar true
  </button>
  <button id="settings-scroll-optional" type="button" onclick={() => { scrollbar = 'optional'; }}>
    Scrollbar optional
  </button>
  <button id="settings-popup-style" type="button" onclick={() => { rawPopupIndex = 9; }}>
    Update inherited popup style
  </button>
  <output id="settings-events">{JSON.stringify(events)}</output>
</ConfigProvider>
