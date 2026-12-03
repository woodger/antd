<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, enUS, InputPassword, type InputPasswordProps } from '@woodger/antd';
  import reference from '../../reference/ant-design-input-password-owner-reference.json' with { type: 'json' };

  const query = new URLSearchParams(globalThis.location?.search);
  const { scenario } = reference.profiles.find(entry => entry.scenario.id === query.get('profile'))
    ?? reference.profiles[0];
  const theme = { token: { motion: false } };
  let owner = $state({
    revision: 0,
    mounted: true,
    blocked: false,
    mode: scenario.mode ?? 'local',
    visible: scenario.shown ?? false,
    toggle: true,
    model: scenario.model ?? null
  });
  let reentered = false;
  let inputElement = $state<HTMLInputElement>();
  let nativeElement = $state<HTMLElement>();
  let instance = $state<{
    focus(options?: { cursor: 'all'; }): void;
    blur(): void;
    setSelectionRange(start: number, end: number, direction: 'backward'): void;
  }>();
  let events = $state<unknown[][]>([]);

  function revise(phase: string, revision: number, nextVisible?: boolean) {
    if (scenario.phase !== phase || (!scenario.repeat && revision !== 0)) return;

    const next = { ...owner, revision: owner.revision + 1 };
    if (scenario.effect === 'remove') next.mounted = false;
    else if (scenario.effect === 'disable') next.blocked = true;
    else if (scenario.effect === 'accept') next.visible = nextVisible ?? false;

    flushSync(() => { owner = next; });
  }

  function requestVisibility(revision: number, next: boolean) {
    events.push(['visible', revision, next]);
    revise('toggle', revision, next);
    if (!scenario.nested || reentered) return;

    reentered = true;
    const toggle = document.querySelector('#password-owner-fixture .ant-input-password-icon');
    const settings = { bubbles: true, cancelable: true };
    const event = scenario.nested === 'keydown'
      ? new KeyboardEvent('keydown', { ...settings, key: ' ' })
      : new MouseEvent(scenario.nested, settings);
    toggle?.dispatchEvent(event);
  }

  const props = $derived.by<InputPasswordProps>(() => {
    const { revision, mode, visible, model, toggle, blocked } = owner;
    return {
      'aria-label': 'Owner password',
      class: 'owner-password',
      'data-revision': String(revision),
      name: 'password',
      defaultValue: model === null ? 'seed' : undefined,
      action: scenario.action === 'hover' ? 'hover' : undefined,
      disabled: blocked,
      iconRender: () => 'Toggle',
      visibilityToggle: toggle ? {
        visible: mode === 'linked' ? visible : undefined,
        onVisibleChange(next) { requestVisibility(revision, next); }
      } : false,
      onFocus(event) {
        events.push(['focus', revision, event.currentTarget.type]);
        revise('focus', revision);
      },
      onBlur(event) {
        const kind = owner.mounted ? 'blur' : 'unmount-blur';
        events.push([kind, revision, event.currentTarget.type]);
      },
      onChange(event) {
        events.push(['change', revision, event.type, event.target.value, event.nativeEvent.type]);
        revise('change', revision);
      }
    };
  });

  function update(patch: Partial<typeof owner>) {
    owner = { ...owner, ...patch, revision: owner.revision + 1 };
  }
</script>

{#snippet stopClick()}
  <button type="button" onmousedown={event => event.preventDefault()} onclick={event => {
    event.stopPropagation();
    events.push(['suffix']);
  }}>Stop suffix click</button>
{/snippet}

<section id="password-owner-fixture">
  <ConfigProvider locale={enUS} {theme}>
    <form onsubmit={event => event.preventDefault()}>
      {#if owner.mounted}
        {#if scenario.model === undefined}
          <InputPassword {...props} suffix={query.has('suffix') ? stopClick : undefined}
            bind:this={instance} bind:inputElement bind:nativeElement />
        {:else}
          <InputPassword {...props} bind:this={instance} bind:inputElement bind:nativeElement
            bind:value={() => owner.model ?? undefined, () => {}} />
        {/if}
      {/if}
    </form>
  </ConfigProvider>
  <button type="button" onclick={() => instance?.focus({ cursor: 'all' })}>Focus editor</button>
  <button type="button" onclick={() => instance?.blur()}>Blur editor</button>
  <button type="button" onclick={() => instance?.setSelectionRange(1, 3, 'backward')}>Set range</button>
  <button type="button" onclick={() => update({ toggle: false })}>Hide toggle</button>
  <button type="button" onclick={() => update({ mode: 'local', toggle: true })}>Release visibility</button>
  <button type="button" onclick={() => update({ model: 'updated' })}>Replace value</button>
  <output id="password-owner-state">{JSON.stringify(owner)}</output>
  <output id="password-owner-events">{JSON.stringify(events)}</output>
  <output id="password-owner-refs">{inputElement?.isConnected ?? false}:{nativeElement?.isConnected ?? false}</output>
</section>
