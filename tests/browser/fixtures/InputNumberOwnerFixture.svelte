<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, InputNumber, type InputNumberFocusOptions, type InputNumberProps,
    type InputNumberStepInfo, type InputNumberValue } from '@woodger/antd';
  import reference from '../../reference/ant-design-input-number-owner-reference.json' with { type: 'json' };

  type Phase = 'key' | 'enter-key' | 'change' | 'binding' | 'value';
  type Value = InputNumberValue | null;
  type KeyEvent = Parameters<NonNullable<InputNumberProps['onKeyDown']>>[0];
  type Editor = { focus(options?: InputNumberFocusOptions): void; blur(): void; };

  const query = new URLSearchParams(globalThis.location?.search);
  const profiles = [...reference.profiles, ...reference.observations];
  const { scenario } = profiles.find(entry => entry.scenario.id === query.get('profile')) ?? profiles[0];
  const phase = query.get('phase') ?? scenario.phase;
  const theme = { token: { motion: false } };
  let instance = $state<Editor>();
  let events = $state<unknown[][]>([]);
  let owner = $state.raw({
    revision: 0, value: scenario.value as Value, step: scenario.step, stringMode: scenario.stringMode,
    mounted: true, notify: true, wheel: scenario.wheel, keyboard: scenario.keyboard
  });

  /** Replaces the settings while a public callback or binding is still on the stack. */
  function revise(from: Phase, revision: number) {
    if (phase !== from || revision) return;

    const next = { ...owner, revision: 1 };
    switch (scenario.update) {
      case 'step':
        next.step = scenario.stringMode ? '0.2' : 2;
        break;
      case 'mode':
        next.stringMode = true;
        next.step = '2';
        break;
      case 'remove':
        next.mounted = false;
        break;
      case 'wheel':
        next.wheel = false;
        break;
      case 'keyboard':
        next.keyboard = false;
        break;
      case 'drop':
        next.notify = false;
        break;
      case 'value':
        next.value = 7;
        break;
    }
    flushSync(() => { owner = next; });
  }

  /** Publishes a value request. The owner chooses the accepted value in onChange. */
  function requestValue(value: Value | undefined) {
    const { revision } = owner;
    events.push(['binding', revision, value]);
    revise('binding', revision);
  }

  const settings = $derived.by(() => {
    const { revision, step, stringMode, notify, wheel, keyboard } = owner;
    return {
      step, stringMode, keyboard, changeOnWheel: wheel,
      onChange(value: Value) {
        events.push(['change', revision, value]);
        if (phase === 'blur') instance?.blur();
        else revise('change', revision);
        if (scenario.accept) owner = { ...owner, value };
      },
      onValueChange(value: Value) {
        events.push(['value', revision, value]);
        revise('value', revision);
      },
      onInput: notify ? (text: string) => events.push(['input', revision, text]) : undefined,
      onStep: notify ? (value: InputNumberValue, info: InputNumberStepInfo) => {
        events.push(['step', revision, value, info.offset, info.type, info.emitter]);
      } : undefined,
      onPressEnter: notify ? (event: KeyEvent) => {
        events.push(['enter', revision, event.key, event.currentTarget.tagName]);
      } : undefined,
      onKeyDown(event: KeyEvent) {
        events.push(['key', revision, event.key]);
        revise(event.key === 'Enter' ? 'enter-key' : 'key', revision);
      }
    } satisfies InputNumberProps<InputNumberValue>;
  });
</script>

<section id="input-number-owner-fixture">
  <ConfigProvider {theme}>
    {#if owner.mounted}
      <InputNumber {...settings} mode="spinner" aria-label="Owner number" min={0} max={scenario.max}
        precision={scenario.precision ?? undefined} bind:value={() => owner.value, requestValue}
        bind:this={instance} />
    {/if}
  </ConfigProvider>
  <button type="button" onclick={() => instance?.focus({ cursor: 'all' })}>Focus number</button>
  <button type="button" onclick={() => instance?.blur()}>Blur number</button>
  <output id="owner-state">{JSON.stringify(owner)}</output>
  <output id="owner-events">{JSON.stringify(events)}</output>
</section>
