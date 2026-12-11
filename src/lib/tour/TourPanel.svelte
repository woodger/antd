<script lang="ts">
  import type { TourPanelInfo, TourProps, TourLocale } from './tour.types';
  import { pickCloseButtonAttributes } from '../close-button-attributes';
  import type { CSSStyle } from '../style/inline-style.types';
  import { hasTourContent, tourStyleText } from './tour.engine';
  import Button from '../button/Button.svelte';
  import TourContent from './TourContent.svelte';
  import CloseOutlined from '../icon/CloseOutlined.svelte';

  let {
    info,
    type,
    locale,
    closeLabel,
    indicatorsRender,
    actionsRender
  }: {
    info: TourPanelInfo<CSSStyle>;
    type: TourProps['type'];
    locale: TourLocale;
    closeLabel: string;
    indicatorsRender?: TourProps['indicatorsRender'];
    actionsRender?: TourProps['actionsRender'];
  } = $props();

  let {
    prefixCls,
    current,
    total = 1,
    closable,
    title,
    description,
    cover,
    nextButtonProps,
    prevButtonProps,
    classNames = {},
    styles = {}
  } = $derived(info);
  let primary = $derived((info.type ?? type) === 'primary');
  let last = $derived(current === total - 1);
  // The value renderer runs before the visibility check, even for a single-step tour.
  const indicators = $derived({
    content: typeof indicatorsRender === 'object'
      ? indicatorsRender?.render(current, total) : undefined,
    visible: total > 1
  });

  function handlePrevious(event: MouseEvent & { currentTarget: HTMLButtonElement; }) {
    const callback = prevButtonProps?.onClick;
    info.onPrev?.();
    callback?.(event);
  }

  function handleNext(event: MouseEvent & { currentTarget: HTMLButtonElement; }) {
    const callback = nextButtonProps?.onClick;
    if (last) {
      info.onFinish?.();
    }
    else {
      info.onNext?.();
    }
    callback?.(event);
  }
</script>

{#snippet actions()}
  {#if current !== 0}
    <Button size="small" type="default" ghost={primary}
      class={[`${prefixCls}-prev-btn`, prevButtonProps?.class].filter(Boolean).join(' ')}
      style={prevButtonProps?.style} onClick={handlePrevious}>
      <TourContent value={prevButtonProps?.children ?? locale.Previous} />
    </Button>
  {/if}<Button size="small" type={primary ? 'default' : 'primary'}
    class={[`${prefixCls}-next-btn`, nextButtonProps?.class].filter(Boolean).join(' ')}
    style={nextButtonProps?.style} onClick={handleNext}>
    <TourContent value={nextButtonProps?.children ?? (last ? locale.Finish : locale.Next)} />
  </Button>
{/snippet}

<div class={`${prefixCls}-panel`}>
  <div class={[`${prefixCls}-section`, classNames.section]} style={tourStyleText(styles.section)}>
    {#if closable}
      <button type="button" onclick={() => info.onClose?.()}
        class={[`${prefixCls}-close`, classNames.close]} style={tourStyleText(styles.close)}
        aria-label={closeLabel} {...pickCloseButtonAttributes(closable)}>{#if closable.closeIcon}<TourContent value={closable.closeIcon} />{:else}<CloseOutlined class={`${prefixCls}-close-icon`} />{/if}</button>
    {/if}
    {#if hasTourContent(cover)}
      <div class={[`${prefixCls}-cover`, classNames.cover]} style={tourStyleText(styles.cover)}>
        <TourContent value={cover} />
      </div>
    {/if}
    {#if hasTourContent(title)}
      <div class={[`${prefixCls}-header`, classNames.header]} style={tourStyleText(styles.header)}>
        <div class={[`${prefixCls}-title`, classNames.title]} style={tourStyleText(styles.title)}>
          <TourContent value={title} />
        </div>
      </div>
    {/if}
    {#if hasTourContent(description)}
      <div class={[`${prefixCls}-description`, classNames.description]} style={tourStyleText(styles.description)}>
        <TourContent value={description} />
      </div>
    {/if}
    <div class={[`${prefixCls}-footer`, classNames.footer]} style={tourStyleText(styles.footer)}>
      {#if indicators.visible}
        <div class={[`${prefixCls}-indicators`, classNames.indicators]} style={tourStyleText(styles.indicators)}>
          {#if typeof indicatorsRender === 'function'}{@render indicatorsRender(current, total)}
          {:else if indicatorsRender}<TourContent value={indicators.content} />
          {:else}{#each Array.from({ length: total }, (_, index) => index) as index}
            <span class={[`${prefixCls}-indicator`, index === current && `${prefixCls}-indicator-active`,
              classNames.indicator]} style={tourStyleText(styles.indicator)}></span>
          {/each}{/if}
        </div>
      {/if}
      <div class={[`${prefixCls}-actions`, classNames.actions]} style={tourStyleText(styles.actions)}>
        {#if typeof actionsRender === 'function'}{@render actionsRender(actions, { current, total })}
        {:else if actionsRender}<TourContent value={actionsRender.render(actions, { current, total })} />
        {:else}{@render actions()}{/if}
      </div>
    </div>
  </div>
</div>
