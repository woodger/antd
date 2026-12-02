<script lang="ts">
  import { flushSync } from 'svelte';
  import { ConfigProvider, enUS, Popconfirm, Popover, Tooltip, type TooltipProps } from '@woodger/antd';
  import source from '../../reference/ant-design-overlay-owner-reference.json' with { type: 'json' };

  type ButtonAction = 'confirm' | 'cancel' | 'confirm-click' | 'cancel-click';
  type Entry = ['open', number, boolean] | ['after', boolean]
    | [ButtonAction, number, string | null];

  const query = new URLSearchParams(globalThis.location?.search);
  const profile = query.get('profile');
  const entry = source.profiles.find(entry => entry.scenario.id === profile);
  const { scenario } = entry ?? source.profiles[0];
  const theme = { token: { motion: false } };
  let owner = $state(0);
  let open = $state(Boolean(scenario.initialOpen));
  let events = $state<Entry[]>([]);
  let resolveConfirmation: (() => void) | undefined;
  const mounted = $derived(!owner || !scenario.remove);
  const overlay = $derived({
    title: 'Confirmation or information',
    trigger: scenario.hover ? 'hover' : 'click',
    mouseEnterDelay: scenario.hover ? 0.45 : 0,
    classNames: { root: 'overlay-owner-popup' },
    destroyOnHidden: true,
    onOpenChange: !owner && scenario.change === 'attach' ? undefined : getListener(owner),
    afterOpenChange: reportCompletion
  } satisfies Partial<TooltipProps>);
  const confirmation = $derived(getConfirmation(owner));

  /** Changes the owner while leaving the accepted visibility under its control. */
  function replaceListener() {
    flushSync(() => { owner = 1; });
  }

  /** Models a function binding that can replace handlers before the request finishes. */
  function acceptOpen(next: boolean | undefined) {
    if (next === undefined) {
      return;
    }

    const replace = !owner && next === scenario.at
      && (scenario.change === 'binding' || scenario.change === 'attach');
    if (replace) {
      flushSync(() => {
        open = next;
        owner = 1;
      });
    }
    else {
      open = next;
    }
  }

  /** Gives each render a listener that identifies the owner receiving the request. */
  function getListener(revision: number) {
    return (next: boolean) => {
      events.push(['open', revision, next]);
      if (!revision && scenario.change === 'notify' && next === scenario.at) {
        replaceListener();
      }
    };
  }

  /** Records visibility completion in the same timeline as the action callbacks. */
  function reportCompletion(next: boolean) {
    events.push(['after', next]);
  }

  /** Keeps the native button as the event target after the owner changes. */
  function recordAction(kind: ButtonAction, revision: number, event: MouseEvent) {
    const target = event.currentTarget;
    events.push([kind, revision, target instanceof Element ? target.tagName : null]);
  }

  /** Starts a confirmation and lets the test resolve the same Promise after a rerender. */
  function confirm(revision: number, event: MouseEvent) {
    recordAction('confirm', revision, event);
    if (!revision && scenario.change === 'confirm') {
      replaceListener();
    }
    if (scenario.pending) {
      const pending = new Promise<void>(resolve => { resolveConfirmation = resolve; });
      return pending;
    }
  }

  /** Replaces the public action handlers when the owner changes. */
  function getConfirmation(revision: number) {
    return {
      onConfirm: (event: MouseEvent) => confirm(revision, event),
      onCancel: (event: MouseEvent) => recordAction('cancel', revision, event),
      okButtonProps: {
        onClick: (event: MouseEvent) => recordAction('confirm-click', revision, event)
      },
      cancelButtonProps: {
        onClick: (event: MouseEvent) => recordAction('cancel-click', revision, event)
      }
    };
  }

  /** Completes the pending request without moving the pointer or reactivating the popup. */
  function completeConfirmation() {
    resolveConfirmation?.();
  }
</script>

{#snippet triggerButton()}
  <button id="owner-trigger" type="button">Trigger</button>
{/snippet}

<section id="overlay-owner-fixture" style="padding:140px">
  <ConfigProvider {theme} locale={enUS}>
    {#if mounted}
      {#if scenario.component === 'Tooltip'}
        <Tooltip {...overlay} bind:open={() => open, acceptOpen} children={triggerButton} />
      {:else if scenario.component === 'Popover'}
        <Popover {...overlay} bind:open={() => open, acceptOpen} children={triggerButton} />
      {:else}
        <Popconfirm {...overlay} {...confirmation} bind:open={() => open, acceptOpen}
          okText="Confirm" cancelText="Cancel" children={triggerButton} />
      {/if}
    {/if}
  </ConfigProvider>
  <button id="replace-listener" type="button" onclick={replaceListener}>Replace listener</button>
  <button id="resolve-confirmation" type="button" onclick={completeConfirmation}>
    Resolve confirmation
  </button>
  <output id="overlay-owner-events">{JSON.stringify(events)}</output>
</section>
