<script lang="ts">
  import { flushSync } from 'svelte';
  import {
    Button, ConfigProvider, Input, InputSearch,
    type InputChangeEvent, type InputProps, type InputSearchButtonContext, type InputSearchProps
  } from '@woodger/antd';
  import reference from '../../reference/ant-design-input-owner-reference.json' with { type: 'json' };

  type Phase = 'change' | 'truncate' | 'format' | 'focus' | 'enter' | 'binding' | 'value'
    | 'search' | 'search-clear' | 'button';
  type Editor = {
    focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }): void;
    blur(): void;
  };

  const query = new URLSearchParams(globalThis.location?.search);
  const profiles = [...reference.profiles, ...reference.observations];
  const { scenario } = profiles.find(entry => entry.scenario.id === query.get('profile')) ?? profiles[0];
  const phase = query.get('phase') ?? scenario.phase;
  const theme = { token: { motion: false } };
  const wave = { disabled: true };

  let owner = $state.raw({ revision: 0, value: scenario.value, mounted: true,
    loading: scenario.loading, notify: true });
  let events = $state<unknown[][]>([]);
  let instance = $state<Editor>();
  let searchEvent: Event | undefined;
  let enterEvent: Event | undefined;
  let buttonEvent: Event | undefined;

  /** Replaces the props before the callback that requested the change has returned. */
  function revise(from: Phase, revision: number) {
    if (phase !== from || revision) return;

    const next = { ...owner, revision: 1 };
    switch (scenario.update) {
      case 'text':
        next.value = 'owner-text';
        break;
      case 'remove':
        next.mounted = false;
        break;
      case 'drop':
        next.notify = false;
        break;
      case 'loading':
        next.loading = true;
        break;
    }
    flushSync(() => { owner = next; });
  }

  /** Reports Svelte's binding write. The controlled owner accepts the value in onChange. */
  function requestValue(value: string | undefined) {
    const { revision } = owner;
    events.push(['binding', revision, value]);
    revise('binding', revision);
  }

  const settings = $derived.by(() => {
    const { revision, notify } = owner;
    const field: InputProps = {
      allowClear: true,
      'aria-label': 'Owner editor',
      count: scenario.count ? {
        max: 3,
        exceedFormatter(text, { max }) {
          revise('format', revision);
          return text.slice(0, max);
        }
      } : undefined,
      onChange(event: InputChangeEvent) {
        const next = event.target.value;
        events.push(['change', revision, event.type, next, event.nativeEvent.type,
          event.target === event.currentTarget, event === searchEvent, event.target.isConnected]);
        revise(event.type === 'compositionend' ? 'truncate' : 'change', revision);
        if (scenario.accept) owner = { ...owner, value: next };
      },
      onValueChange(value: string) {
        events.push(['value', revision, value]);
        revise('value', revision);
      },
      oninput(event) {
        events.push(['native-input', revision, event.type]);
      },
      onClear() {
        events.push(['clear', revision]);
      },
      onFocus(event) {
        events.push(['focus', revision, event.currentTarget.tagName]);
        revise('focus', revision);
      },
      onPressEnter(event) {
        enterEvent = event;
        events.push(['enter', revision, event.key, event.currentTarget.tagName]);
        revise('enter', revision);
      },
      onKeyDown(event) {
        events.push(['key', revision, event.key, event === enterEvent, event.currentTarget.tagName]);
      },
      onCompositionStart(event) {
        events.push(['compose-start', revision, event.type]);
      },
      onCompositionEnd(event) {
        events.push(['compose-end', revision, event.type]);
      }
    };

    const onSearch: InputSearchProps['onSearch'] = notify ? (text, event, info) => {
      searchEvent = event;
      const target = event?.currentTarget;
      events.push(['search', revision, info?.source, typeof text, text ?? null, event?.type,
        target instanceof Element ? target.tagName : null, event === enterEvent || event === buttonEvent]);
      revise(info?.source === 'clear' ? 'search-clear' : 'search', revision);
    } : undefined;

    return {
      field,
      onSearch,
      onButtonClick(event: MouseEvent) {
        buttonEvent = event;
        const target = event.currentTarget;
        events.push(['button', revision, target instanceof Element ? target.tagName : null]);
        revise('button', revision);
      }
    };
  });
</script>

{#snippet customButton(context: InputSearchButtonContext)}
  {#if scenario.button === 'antd'}
    <Button {...context.getButtonProps({ onclick: settings.onButtonClick })}>Find</Button>
  {:else}
    <button {...context.getNativeProps({ type: 'button', onclick: settings.onButtonClick })}>Find</button>
  {/if}
{/snippet}

<section id="input-owner-fixture">
  <ConfigProvider {theme} {wave}>
    {#if owner.mounted}
      {#if scenario.control === 'search'}
        <InputSearch {...settings.field} loading={owner.loading} onSearch={settings.onSearch}
          enterButton={scenario.button === 'default' ? 'Find' : customButton}
          bind:value={() => owner.value, requestValue} bind:this={instance} />
      {:else}
        <Input {...settings.field} bind:value={() => owner.value, requestValue} bind:this={instance} />
      {/if}
    {/if}
  </ConfigProvider>
  <button type="button" onclick={() => instance?.focus({ cursor: 'all' })}>Focus editor</button>
  <button type="button" onclick={() => instance?.blur()}>Blur editor</button>
  <output id="owner-state">{JSON.stringify(owner)}</output>
  <output id="owner-events">{JSON.stringify(events)}</output>
</section>
