<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ConfigProvider, Form, FormItem, Mentions, createForm,
    type MentionsComponentConfig, type MentionsOption,
    type MentionsSlots, type MentionsSemantic, type MentionsStyle
  } from '@woodger/antd';

  let { profile, cssObjects = false }: { profile: string; cssObjects?: boolean; } = $props();
  let revised = $state(false);
  let autoSize = $state(untrack(() => profile === 'autosize'));
  const form = createForm({ initialValues: {} });
  let events = $state<(string | undefined)[][]>([]);
  const options = [{ value: 'alice', label: 'Alice' }, { value: 'alina', label: 'Alina' }];

  /** Gives discernible classes of each source in all four slots. */
  function slots(scope: string): MentionsSlots {
    return {
      root: scope + '-root', textarea: scope + '-textarea',
      popup: scope + '-popup', suffix: scope + '-suffix'
    };
  }

  /** Runs the same fixture with legacy CSS text or the original CSS object shape. */
  function authoredStyle(text: string, properties: Exclude<MentionsStyle, string | null>) {
    return cssObjects ? properties : text;
  }

  let config = $derived<MentionsComponentConfig>({
    class: revised ? 'new-wrapper' : 'provider-wrapper',
    variant: revised ? 'outlined' : 'filled',
    allowClear: { clearIcon: contextIcon },
    classNames: slots(revised ? 'revised' : 'context'),
    styles: ({ props }) => {
      const letterSpacing = props.status === 'error' ? 3 : 1;
      return {
        root: authoredStyle('margin-top:4px;padding-bottom:4px', { marginTop: 4, paddingBottom: 4 }),
        textarea: authoredStyle(
          `font:inherit;font-family:monospace;font-size:16px;letter-spacing:${letterSpacing}px`,
          { font: 'inherit', fontFamily: 'monospace', fontSize: 16, letterSpacing }
        ),
        popup: authoredStyle('background-color:#aabbcc;padding-top:3px;z-index:5', {
          backgroundColor: '#aabbcc', paddingTop: 3, zIndex: 5
        }),
        suffix: authoredStyle('opacity:0.65', { opacity: 0.65 })
      };
    },
    style: authoredStyle('margin-top:5px;padding-bottom:5px', { marginTop: 5, paddingBottom: 5 })
  });

  const classes: MentionsSemantic = ({ props }) => ({
    ...slots('local'),
    textarea: 'local-textarea seen-' + props.status + '-' + (props.variant ?? 'none')
      + '-' + String(Boolean(props.disabled))
  });
  let styles = $derived.by<MentionsSlots<MentionsStyle>>(() => {
    const height = revised ? 71 : 59;
    return {
      root: authoredStyle('margin-top:7px;padding-bottom:7px', { marginTop: 7, paddingBottom: 7 }),
      textarea: profile === 'autosize' ? authoredStyle(`height:${height}px`, { height }) : undefined,
      popup: authoredStyle('padding-top:9px;z-index:0', { paddingTop: 9, zIndex: 0 })
    };
  });

  /** The local portal is requested at the first opening. */
  function getContainer() {
    const container = document.getElementById('portal');
    if (!container) {
      throw new Error('Missing Mentions test portal');
    }
    return container;
  }

  /** Compares the publication of the full value with the callback choice. */
  function select(option: MentionsOption, prefix: string) {
    events.push(['select', option.value, prefix]);
  }
</script>

{#snippet contextIcon()}<b data-clear-marker="context">Clear</b>{/snippet}
{#snippet control()}
  <Mentions
    prefixCls="compose"
    disabled={false}
    status={profile === 'pristine' ? undefined : revised ? 'error' : 'warning'}
    variant={revised ? undefined : 'borderless'}
    class="local-wrapper"
    rootClassName="outer-identity"
    popupClassName="local-popup-name"
    getPopupContainer={getContainer}
    {options}
    allowClear={profile === 'local-off' ? false : profile === 'live' ? true : undefined}
    autoSize={autoSize ? { minRows: 1, maxRows: 2 } : false}
    classNames={classes}
    {styles}
    style={authoredStyle('margin-top:9px;resize:vertical', { marginTop: 9, resize: 'vertical' })}
    aria-label="Mention"
    onChange={value => events.push(['change', value])}
    onSelect={select}
    onClear={() => events.push(['clear'])}
  />
{/snippet}

<button type="button" onclick={() => revised = true}>Update Mentions styles</button>
<button type="button" onclick={() => autoSize = false}>Use authored height</button>
<output id="mention-events">{JSON.stringify(events)}</output>
<div id="portal"></div>
<ConfigProvider mentions={config} theme={{ token: { motion: false } }}>
  {#if profile === 'record-reset'}
    <ConfigProvider mentions={{}}>{@render control()}</ConfigProvider>
  {:else if profile === 'pristine'}
    <Form {form}><FormItem>{@render control()}</FormItem></Form>
  {:else}
    {@render control()}
  {/if}
</ConfigProvider>
