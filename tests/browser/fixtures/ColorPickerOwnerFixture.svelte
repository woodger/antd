<script lang="ts">
  import { flushSync } from 'svelte';
  import { ColorPicker, ConfigProvider, enUS, type Color, type ColorValue } from '@woodger/antd';
  import source from '../../reference/ant-design-color-picker-owner-reference.json' with { type: 'json' };

  type Entry = ['change', number, string, boolean, string]
    | ['complete', number, string, boolean, boolean] | ['clear', number] | ['open', number, boolean];

  interface Owner {
    revision: number;
    mounted: boolean;
    value: ColorValue;
    notify: boolean;
    disabledAlpha: boolean;
  }

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = source.profiles.find(({ scenario }) => scenario.id === query.get('profile'));
  const { scenario } = profile ?? source.profiles[0];
  const initial = scenario.start ?? '#1677ff';
  const mode = Array.isArray(initial) ? ['single', 'gradient'] as const : 'single';
  const theme = { token: { motion: false } };
  const presets = [{ label: 'Samples', colors: ['#ff8800', '#3388aa'] }];
  let owner = $state.raw<Owner>({ revision: 0, mounted: true, value: initial,
    notify: scenario.notify ?? true, disabledAlpha: false });
  let events = $state<Entry[]>([]);
  let lastColor: Color | undefined;

  const settings = $derived.by(() => {
    const { revision, disabledAlpha, notify, value } = owner;
    return {
      value: scenario.local ? undefined : value,
      disabledAlpha,
      onChange(color: Color, css: string) {
        lastColor = color;
        events.push(['change', revision, css, color.cleared, color.toCssString()]);
        revise('change', revision);
        if (scenario.accept) owner = { ...owner, value: color };
      },
      onChangeComplete: notify ? (color: Color) => {
        events.push(['complete', revision, color.toCssString(), color.cleared, lastColor === color]);
        revise('complete', revision);
      } : undefined,
      onClear() {
        events.push(['clear', revision]);
      },
      onOpenChange(open: boolean) {
        events.push(['open', revision, open]);
      }
    };
  });

  /** Commits the owner's replacement while the originating callback is still on the stack. */
  function revise(phase: 'change' | 'complete', revision: number) {
    const update = scenario.update;
    if (revision || update?.phase !== phase) return;

    const { phase: _phase, ...changes } = update;
    flushSync(() => { owner = { ...owner, ...changes, revision: 1 }; });
  }

  /** Keeps accepted Color instances comparable with the initial string and stop-array props. */
  function ownerSnapshot() {
    const value = owner.value;
    return { ...owner, value: value && typeof value === 'object' && 'toCssString' in value
      ? value.toCssString() : value };
  }
</script>

{#snippet display(color: Color)}<span id="color-owner-rendered">{String(color.cleared)}:{color.toCssString()}</span>{/snippet}

<section id="color-owner-fixture" style="margin:32px">
  <ConfigProvider {theme} locale={enUS}>
    {#if owner.mounted}<ColorPicker {...settings} defaultValue={initial} {mode} {presets}
      allowClear open destroyOnHidden format="hex" showText={display} />{/if}
  </ConfigProvider>
  <output id="color-owner-events">{JSON.stringify(events)}</output>
  <output id="color-owner-state">{JSON.stringify(ownerSnapshot())}</output>
</section>
