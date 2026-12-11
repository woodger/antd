import { useConfig } from '../config-provider/config-context';
import { useDesignTokenContext, useRuntimeStyles } from '../theme/theme-context.svelte';
import { retainWaveStyle } from './wave-style.dom';
import { connectWave } from './wave.dom';
import type { WaveColorSource, WaveComponent } from './wave.types';

/** Attachment preserves DOM control and reads the current config/token in the delayed callback. */
export function useWave(
  component: WaveComponent,
  getDisabled: () => boolean,
  getColorSource: () => WaveColorSource | undefined = () => undefined
) {
  const config = useConfig();
  const context = useDesignTokenContext();
  const runtimeStyles = useRuntimeStyles();

  return (node: HTMLElement) => {
    const runtime = connectWave(node, () => {
      const prefix = config.getPrefixCls('wave');
      const { hashId, token } = context.state;

      return {
        config: config.wave,
        style: runtimeStyles ? { prefix, nonce: config.csp?.nonce } : undefined,
        info: {
          className: hashId ? `${prefix} ${hashId}` : prefix,
          token,
          hashId,
          component,
          colorSource: getColorSource()
        }
      };
    });
    $effect(() => {
      if (runtimeStyles) {
        const prefix = config.getPrefixCls('wave');
        return retainWaveStyle(node, { prefix, nonce: config.csp?.nonce });
      }
    });
    $effect(() => runtime.listen(getDisabled(), config.wave?.triggerType));

    return () => runtime.destroy();
  };
}
