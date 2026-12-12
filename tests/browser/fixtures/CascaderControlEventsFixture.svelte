<script lang="ts">
  import { Cascader } from '@woodger/antd';
  import type { CascaderTriggerInfo } from '@woodger/antd';
  import type { Snippet } from 'svelte';

  let { profile }: { profile: string } = $props();
  const options = [
    { value: 'choice', label: 'Choice' },
    { value: 'second', label: 'Second' }
  ];
  let events = $state<unknown[][]>([]);
  let listen = $state(true);
  const custom = $derived(profile === 'children' || profile === 'children-nested'
    || profile === 'programmatic-trigger');
  const native = $derived(profile === 'native' || profile === 'veto' ? {
    onmousedown: report('native-mouse-down'),
    onclick: report('native-click', profile === 'veto'),
    onkeydown: report('native-key-down'),
    onkeyup: report('native-key-up')
  } : {});

  /** Capture DOM and cancellation while the event still has a currentTarget. */
  function report(name: string, cancel = false) {
    return (event: MouseEvent | KeyboardEvent) => {
      if (cancel) event.preventDefault();

      const target = event.target instanceof Element ? event.target.localName : null;
      const current = event.currentTarget;
      const region = current instanceof Element
        ? current.matches('.ant-select') ? 'selector'
          : current.matches('.ant-cascader-dropdown') ? 'popup' : current.localName
        : null;
      const key = event instanceof KeyboardEvent ? event.key : null;
      events.push([name, region, target, key, event.defaultPrevented]);
    };
  }
</script>

{#snippet trigger(info: CascaderTriggerInfo)}
  <button id="custom-trigger" type="button" aria-expanded={info.open}
    onkeydown={info.onKeyDown} onkeyup={info.onKeyUp}
    onclick={event => {
      info.onClick(profile === 'programmatic-trigger' ? undefined : event);
      report('own-click')(event);
    }}>Choose a path</button>
{/snippet}

{#snippet popupContent(menu: Snippet)}
  {@render menu()}
  <button id="popup-button" type="button" onmousedown={event => event.stopPropagation()}
    onclick={report('popup-click')}>Popup action</button>
{/snippet}

<div style="
  width:240px;
  margin:32px;
">
  <Cascader id="cascader-field" class="control-owner" {options} showSearch={profile !== 'readonly'}
    open={profile === 'controlled' ? false : undefined} transitionName=""
    components={profile === 'editor' ? { input: 'textarea' } : undefined}
    children={custom ? trigger : undefined}
    getPopupContainer={profile === 'nested-popup' || profile === 'children-nested'
      ? node => node : undefined}
    popupRender={profile === 'popup-content' ? popupContent : undefined}
    defaultValue={profile === 'clear' ? ['choice'] : undefined}
    onInputKeyDown={report('input-key-down', profile === 'veto')}
    onKeyDown={report('key-down')} onKeyUp={report('key-up')}
    onMouseDown={listen ? report('mouse-down') : undefined} onClick={report('click')}
    onOpenChange={open => events.push(['open', open])}
    onChange={value => events.push(['change', value ?? null])}
    {...native} />
</div>
<button id="listener" type="button" onmousedown={event => event.preventDefault()}
  onclick={() => { listen = !listen; }}>Toggle mousedown callback</button>
<output id="control-events">{JSON.stringify(events)}</output>
