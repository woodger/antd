<script lang="ts">
  import {
    ConfigProvider, Dropdown, Popconfirm, Popover, Slider, Tooltip, TypographyParagraph,
    type DropdownOpenChangeInfo, type SliderTooltipConfig
  } from '@woodger/antd';
  import {
    delayOwnerProfiles, delayOwnerSeconds, delayOwnerText, delayOwnerWidgets
  } from '../popup/overlay-delay-owner-driver';

  const query = new URLSearchParams(location.search);
  const widget = delayOwnerWidgets.find(value => value === query.get('widget'));
  const profile = delayOwnerProfiles.find(value => value.id === query.get('profile'));
  if (!widget || !profile) throw new Error('Missing overlay delay owner case');

  let armed = $state(false);
  let revision = $state(0);
  let open = $state<boolean | undefined>(profile.initialOpen);
  type OpenEvent = [number, boolean, DropdownOpenChangeInfo['source']?];
  let events = $state<OpenEvent[]>([]);
  const theme = { token: { motion: false } };
  const noActions = [] as const;
  const hover = ['hover'] as const;
  const focus = ['focus'] as const;
  const menu = { items: [{ key: 'entry', label: 'Entry' }] };
  const options = $derived({
    title: 'Delayed popup',
    defaultOpen: profile.defaultOpen,
    trigger: noActions,
    showAction: armed && profile.action === 'enter' ? hover : noActions,
    hideAction: armed && profile.action === 'blur' ? focus : noActions,
    mouseEnterDelay: delayOwnerSeconds,
    blurDelay: delayOwnerSeconds,
    classNames: { root: 'delay-owner-popup' },
    onOpenChange: makeListener(revision)
  });
  const sliderTooltip = $derived<SliderTooltipConfig>({
    open,
    trigger: profile.id === 'attach-default-hover' ? undefined : 'hover',
    mouseEnterDelay: delayOwnerSeconds,
    mouseLeaveDelay: delayOwnerSeconds,
    onOpenChange: revision ? options.onOpenChange : undefined
  });
  const { nextOpen } = profile;

  // The committed listener accepts the request and records its own revision.
  function makeListener(owner: number) {
    return (next: boolean, info?: DropdownOpenChangeInfo) => {
      const event: OpenEvent = info ? [owner, next, info.source] : [owner, next];
      events.push(event);
      open = next;
    };
  }

  // Activates controlled state and a replacement listener while the timer is pending.
  function takeControl() {
    revision = 1;
    open = nextOpen;
  }
</script>

{#snippet trigger()}
  <button id="delay-trigger" type="button">Trigger</button>
{/snippet}

<section id="overlay-delay-owner-fixture" style="padding: 120px">
  <ConfigProvider {theme}>
    {#if widget === 'typography'}
      <TypographyParagraph id="delay-trigger" tabindex={0} style="width: 128px"
        children={delayOwnerText} ellipsis={{ tooltip: { ...options, open } }} />
    {:else if widget === 'tooltip'}
      <Tooltip {...options} bind:open={() => open, () => {}} children={trigger} />
    {:else if widget === 'popover'}
      <Popover {...options} bind:open={() => open, () => {}} content="Body" children={trigger} />
    {:else if widget === 'dropdown'}
      <Dropdown {menu} trigger={armed ? hover : noActions}
        mouseEnterDelay={profile.id === 'default-enter' ? undefined : delayOwnerSeconds}
        classNames={options.classNames} onOpenChange={options.onOpenChange}
        bind:open={() => open, () => {}} children={trigger} />
    {:else if widget === 'slider'}
      <div id="delay-slider" style="width: 350px">
        {#if profile.action === 'slider-leave'}
          <Slider range defaultValue={[25, 75]} tooltip={sliderTooltip} />
        {:else}
          <Slider defaultValue={25} tooltip={sliderTooltip} />
        {/if}
      </div>
    {:else}
      <Popconfirm {...options} bind:open={() => open, () => {}} children={trigger} />
    {/if}
  </ConfigProvider>
  <button id="delay-outside" type="button">Outside</button>
  <button id="arm-delay" type="button" onclick={() => { armed = true; }}>Enable trigger actions</button>
  <button id="take-control" type="button" onclick={takeControl}>Change owner</button>
  <output id="delay-events" hidden>{JSON.stringify(events)}</output>
</section>
