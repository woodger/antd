<script module lang="ts">
  export type CascaderSemanticProfile = 'default' | 'single' | 'multiple';
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import { Cascader, ConfigProvider, Form, FormItem, type CascaderSemantic } from '@woodger/antd';

  const searchParams = new URLSearchParams(globalThis.location?.search);
  const requested = searchParams.get('profile');
  let {
    profile = requested === 'single' || requested === 'multiple' ? requested : 'default',
    initialPhase = 0
  }: { profile?: CascaderSemanticProfile; initialPhase?: number; } = $props();
  let phase = $state(untrack(() => initialPhase));
  const theme = { token: { motion: false } };
  const authoredKeys = ['options', 'fieldNames', 'showSearch', 'value', 'defaultValue',
    'multiple', 'open', 'defaultOpen'] as const;
  const singleFields = { value: 'code', label: 'caption' } as const;
  const multipleFields = { value: 'slug' } as const;
  const defaultPaths = [['west']];
  let defaults = $derived(phase ? { multiple: undefined } : {});
  let single = $derived({
    options: [
      { value: 'district', code: null, caption: 'Coast', region: phase ? 'south' : 'east' },
      { value: 'zero', code: 0, caption: 'Zero', region: 'west' }
    ],
    fieldNames: singleFields,
    value: [phase ? 0 : null],
    showSearch: { searchValue: phase ? 'Zero' : '' },
    open: Boolean(phase),
    ...(phase ? { variant: 'borderless', size: 'small', status: 'error', multiple: false } as const : {})
  });
  let multiple = $derived({
    options: [
      { value: 1, slug: 'west', label: 'West', region: phase ? 'hill' : 'coastal' },
      { value: 2, slug: 'south', label: 'South', region: 'plain' }
    ],
    fieldNames: multipleFields,
    defaultValue: defaultPaths,
    defaultOpen: true,
    multiple: true as const,
    ...(phase ? {
      value: [['south']], open: false, size: 'small', variant: 'outlined',
      status: 'error', disabled: false
    } as const : {})
  });
  let authored = $derived(profile === 'single' ? single : profile === 'multiple' ? multiple : defaults);

  /** Outputs the callback snapshot as a CSS marker, including the identity of each authored prop. */
  function snapshot(props: CascaderSemantic['props'], original: Record<string, unknown>) {
    const ownership = Object.fromEntries(authoredKeys.map(key => {
      if (!Object.hasOwn(props, key)) return [key, 'absent'];
      const same = Object.hasOwn(original, key) && original[key] === props[key];
      return [key, same ? 'same' : 'different'];
    }));
    const fields = props.fieldNames;
    const search = props.showSearch;
    const field = fields !== null && typeof fields === 'object' && 'value' in fields
      ? fields.value : null;
    const searchValue = search !== null && typeof search === 'object' && 'searchValue' in search
      ? search.searchValue : null;
    return encodeURIComponent(JSON.stringify({
      authored: ownership, value: props.value ?? null, defaultValue: props.defaultValue ?? null,
      multiple: props.multiple ?? null, open: props.open ?? null, defaultOpen: props.defaultOpen ?? null,
      field, searchValue, region: props.options?.[0]?.region ?? null,
      presentation: {
        disabled: props.disabled, size: props.size, variant: props.variant, status: props.status ?? null
      }
    }));
  }
</script>

<section id="cascader-semantic-fixture">
  <select aria-label="Cascader semantic phase" bind:value={phase}>
    <option value={0}>Initial</option>
    <option value={1}>Updated</option>
  </select>
  <ConfigProvider {theme} componentSize={profile === 'single' ? 'large' : undefined}
    cascader={{
      variant: profile === 'single' ? 'filled' : undefined,
      classNames: () => ({ root: 'sem-provider' }),
      styles: ({ props }) => ({ root: { '--semantic-provider': snapshot(props, authored) } })
    }}>
    {#if profile === 'single'}
      <Cascader {...single} class="semantic-control"
        classNames={({ props }) => ({ root: 'sem-' + (props.fieldNames?.value ?? 'default') })}
        styles={({ props }) => ({ root: {
          '--semantic-region': props.options?.[0]?.region,
          '--semantic-local': snapshot(props, single)
        } })} />
    {:else if profile === 'multiple'}
      <Form disabled size="large" variant="underlined">
        <FormItem validateStatus="warning">
          <Cascader {...multiple} class="semantic-control"
            classNames={({ props }) => ({ root: 'sem-' + (props.fieldNames?.value ?? 'default') })}
            styles={({ props }) => ({ root: {
              '--semantic-region': props.options?.[0]?.region,
              '--semantic-local': snapshot(props, multiple)
            } })} />
        </FormItem>
      </Form>
    {:else}
      <Cascader {...defaults} class="semantic-control"
        classNames={({ props }) => ({ root: 'sem-' + (props.fieldNames?.value ?? 'default') })}
        styles={({ props }) => ({ root: {
          '--semantic-region': 'none', '--semantic-local': snapshot(props, defaults)
        } })} />
    {/if}
  </ConfigProvider>
</section>
