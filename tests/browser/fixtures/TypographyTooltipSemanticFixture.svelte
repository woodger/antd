<script lang="ts">
  import { ConfigProvider, TypographyText } from '@woodger/antd';
  import type { TooltipSemanticProps } from '@woodger/antd';
  import { readTypographyTooltipProps, tooltipTitles } from '../typography/typography-tooltip-semantics-driver';

  let { onSemantic, withActions = false }: {
    onSemantic: (layer: string, props: ReturnType<typeof readTypographyTooltipProps>) => void;
    withActions?: boolean;
  } = $props();
  let changed = $state(false);
  let open = $state(false);
  const title = $derived(tooltipTitles[changed ? 1 : 0]);
  const overlay = { render: () => popupDraft };

  /** Resolves the portal only when the client displays the tooltip. */
  function getContainer() {
    return document.body;
  }

  /** Keeps provider classes alongside the classes selected by the owner. */
  function providerClasses({ props }: { props: TooltipSemanticProps; }) {
    onSemantic('providerClasses', readTypographyTooltipProps(props, getContainer));
    return { root: 'semantic-audit audit-provider' };
  }

  /** Sets the provider outline, which the owner can partially override. */
  function providerStyles({ props }: { props: TooltipSemanticProps; }) {
    onSemantic('providerStyles', readTypographyTooltipProps(props, getContainer));
    return { root: {
      outlineWidth: '1px',
      outlineStyle: 'solid'
    } };
  }

  /** Derives the popup's class from the owner's authored title. */
  function localClasses({ props }: { props: TooltipSemanticProps; }) {
    onSemantic('localClasses', readTypographyTooltipProps(props, getContainer));
    return { root: props.title === tooltipTitles[0] ? 'audit-initial' : 'audit-updated' };
  }

  /** Overrides one outline declaration from the authored title. */
  function localStyles({ props }: { props: TooltipSemanticProps; }) {
    onSemantic('localStyles', readTypographyTooltipProps(props, getContainer));
    return { root: { outlineWidth: props.title === tooltipTitles[0] ? '3px' : '5px' } };
  }
</script>

{#snippet popupDraft()}
  <input id="semantic-draft" aria-label="Overlay editor" value="Initial overlay draft" />
{/snippet}

<ConfigProvider theme={{ token: { motion: false } }} tooltip={{ arrow: false, mouseLeaveDelay: 0.4,
  classNames: providerClasses, styles: providerStyles }}>
  <button id="semantic-change" type="button" onclick={() => changed = !changed}>Change title</button>
  <button id="semantic-open" type="button" onclick={() => open = true}>Open tooltip</button>
  <TypographyText id="semantic-trigger" style="
      display: block;
      width: 130px;
    "
    editable={withActions && { tooltip: 'Edit entry' }}
    copyable={withActions && { tooltips: 'Copy entry' }}
    ellipsis={!withActions && { tooltip: {
      title, overlay, open, trigger: [], mouseEnterDelay: 0,
      getPopupContainer: getContainer, classNames: localClasses, styles: localStyles
    } }} children="A Typography line with an overlay and an authored semantic title." />
</ConfigProvider>
