import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TypographyTooltipSemanticFixture from './TypographyTooltipSemanticFixture.svelte';
import type { readTypographyTooltipProps } from '../typography/typography-tooltip-semantics-driver';

const target = document.getElementById('root');
if (!target) {
  throw new Error('Missing the Typography semantic fixture target');
}

const output = document.createElement('output');
output.id = 'semantic-records';
output.hidden = true;
output.textContent = '{}';
document.body.append(output);
const calls: Record<string, ReturnType<typeof readTypographyTooltipProps>> = {};

/** Publishes the most recent input of each callback to the browser assertion. */
function onSemantic(layer: string, props: ReturnType<typeof readTypographyTooltipProps>) {
  calls[layer] = props;
  output.textContent = JSON.stringify(calls);
}

mount(TypographyTooltipSemanticFixture, { target, props: { onSemantic } });
