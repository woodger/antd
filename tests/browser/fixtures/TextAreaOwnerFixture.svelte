<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, Form, FormItem, TextArea, createForm, type TextAreaProps } from '@woodger/antd';
  import reference from '../../reference/ant-design-textarea-owner-reference.json' with { type: 'json' };

  const query = new URLSearchParams(globalThis.location?.search);
  const { scenario } = reference.profiles.find(entry => entry.scenario.id === query.get('profile'))
    ?? reference.profiles[0];
  const phase = query.get('phase') ?? scenario.phase;
  const bound = scenario.model !== undefined || phase === 'binding';
  const inForm = query.has('form');
  const withRefs = query.has('refs');
  const theme = { token: { motion: false } };
  const form = createForm({ initialValues: { notes: '' } });

  let owner = $state({
    revision: 0,
    mounted: true,
    model: scenario.model ?? (bound ? scenario.defaultValue : undefined) ?? null,
    notify: true,
    autoSize: Boolean(scenario.autosize),
    width: 240
  });
  let events = $state<unknown[][]>([]);
  let nativeElement = $state<HTMLTextAreaElement>();
  let rootElement = $state<HTMLElement>();
  let instance = $state<{
    focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all'; }): void;
    blur(): void;
  }>();
  let formRef = $state(false);
  let enterEvent: KeyboardEvent | undefined;

  function revise(action: string, revision: number, value?: string) {
    if (phase !== action || (!scenario.repeat && revision !== 0)) return;

    const next = { ...owner, revision: owner.revision + 1 };
    if (scenario.effect === 'accept') next.model = value ?? null;
    else if (scenario.effect === 'unmount') next.mounted = false;
    else if (scenario.effect === 'remove-handler') next.notify = false;
    else if (scenario.effect === 'stop-autosize') next.autoSize = false;

    flushSync(() => { owner = next; });
  }

  function handleValueBinding(value: string | undefined) {
    const { revision } = owner;
    events.push(['binding', revision, value]);
    revise('binding', revision, value);
  }

  const settings = $derived.by<TextAreaProps>(() => {
    const { revision, notify, autoSize, width } = owner;
    return {
      'aria-label': 'Owner textarea',
      'data-revision': revision,
      class: 'owner-editor',
      defaultValue: scenario.defaultValue,
      allowClear: scenario.allowClear,
      onChange: notify ? event => {
        const value = event.target.value;
        events.push(['change', revision, event.type, value, event.nativeEvent.type,
          event.currentTarget === event.target, event.target.isConnected]);
        const action = event.type === 'compositionend' ? 'finish' : event.type === 'click' ? 'clear' : 'change';
        revise(action, revision, value);
      } : undefined,
      onClear() { events.push(['clear', revision]); },
      onFocus(event) {
        events.push(['focus', revision, event.currentTarget.tagName]);
        revise('focus', revision);
      },
      onBlur(event) {
        const kind = owner.mounted ? 'blur' : 'unmount-blur';
        events.push([kind, revision, event.currentTarget.tagName]);
        revise('blur', revision);
      },
      onPressEnter(event) {
        enterEvent = event;
        events.push(['enter', revision, event.key]);
        event.preventDefault();
        revise('enter', revision);
      },
      onKeyDown(event) {
        events.push(['key', revision, event.key, event.isComposing, event === enterEvent]);
      },
      onMouseDown(event) {
        events.push(['mousedown', revision, event.currentTarget.tagName]);
        revise('mousedown', revision);
      },
      onCompositionStart(event) { events.push(['compose-start', revision, event.type]); },
      onCompositionEnd(event) { events.push(['compose-end', revision, event.type]); },
      onValueChange(value) {
        events.push(['value', revision, value]);
        revise('value', revision, value);
      },
      onbeforeinput(event) { events.push(['native-beforeinput', revision, event.type]); },
      oninput(event) { events.push(['native-input', revision, event.type]); },
      onfocus(event) { events.push(['native-focus', revision, event.type]); },
      onblur(event) { events.push(['native-blur', revision, event.type]); },
      onkeydown(event) { events.push(['native-key', revision, event.key]); },
      onmousedown(event) { events.push(['native-mousedown', revision, event.type]); },
      oncompositionstart(event) { events.push(['native-compose-start', revision, event.type]); },
      oncompositionend(event) { events.push(['native-compose-end', revision, event.type]); },
      count: scenario.count ? {
        max: 3,
        exceedFormatter(value, { max }) {
          events.push(['format', revision, value]);
          revise('format', revision);
          return value.slice(0, max);
        }
      } : undefined,
      ...(scenario.autosize ? {
        autoSize: autoSize ? { minRows: 1, maxRows: 4 } : false,
        rows: 1,
        style: {
          width,
          lineHeight: '20px',
          padding: '4px 8px',
          fontSize: 16,
          fontFamily: 'monospace',
          minHeight: 0,
          borderWidth: 1,
          boxSizing: 'border-box'
        },
        onResize({ width, height }: { width: number; height: number; }) {
          events.push(['resize', revision, width, height]);
          if (height >= 70) revise('resize', revision);
        }
      } : {})
    };
  });

  function readFormRef() {
    const root = document.querySelector('#textarea-owner-fixture .owner-editor');
    const registered = form.getFieldInstance<{ nativeElement?: HTMLElement; }>('notes');
    formRef = Boolean(root && registered?.nativeElement === root);
  }

  function resize() {
    owner = { ...owner, width: 180, revision: owner.revision + 1 };
  }
</script>

{#snippet editor()}
  {#if bound}
    <TextArea {...settings} bind:this={instance}
      bind:value={() => owner.model ?? undefined, handleValueBinding} />
  {:else if withRefs}
    <TextArea {...settings} bind:this={instance} bind:nativeElement bind:rootElement />
  {:else}
    <TextArea {...settings} bind:this={instance} />
  {/if}
{/snippet}

<section id="textarea-owner-fixture">
  <ConfigProvider {theme}>
    {#if owner.mounted}
      {#if inForm}
        <Form {form}><FormItem name="notes">{@render editor()}</FormItem></Form>
      {:else}
        {@render editor()}
      {/if}
    {/if}
  </ConfigProvider>
  <button type="button" onclick={() => instance?.focus({ cursor: 'all' })}>Focus editor</button>
  <button type="button" onclick={() => instance?.blur()}>Blur editor</button>
  <button type="button" onclick={resize}>Resize editor</button>
  {#if inForm}
    <button type="button" onclick={readFormRef}>Read form ref</button>
    <button type="button" onclick={() => form.focusField('notes')}>Focus form field</button>
    <output id="textarea-owner-form-ref">{formRef}</output>
  {/if}
  {#if withRefs}
    <button type="button" onclick={() => { owner.mounted = false; }}>Unmount editor</button>
    <output id="textarea-owner-refs">{nativeElement?.tagName ?? ''}:{rootElement?.tagName ?? ''}</output>
  {/if}
  <output id="textarea-owner-state">{JSON.stringify(owner)}</output>
  <output id="textarea-owner-events">{JSON.stringify(events)}</output>
</section>
