<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { useStepsIcon } from './steps-icon-context';
  import { inlineStyleText } from '../style/inline-style-layers.engine';
  import type { CSSStyle } from '../style/inline-style.types';
  let { children, class: className = '', style, ...rest }: Omit<
    HTMLAttributes<HTMLSpanElement>,
    'children' | 'style' | 'class'
  > & {
    children?: Snippet;
    class?: string;
    style?: CSSStyle;
  } = $props();
  const context = useStepsIcon();
</script>

<span {...rest} data-ant-step-part="icon"
  class={[`${context?.prefixCls ?? 'ant-steps'}-item-icon`, context?.className, className]}
  style={inlineStyleText(context?.style, style)}
  aria-hidden={context?.decorative === false ? undefined : true} inert={context?.decorative !== false}>
  {@render children?.()}
</span>
