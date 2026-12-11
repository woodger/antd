import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import NativeTooltipSemanticFixture from './NativeTooltipSemanticFixture.svelte';
import { nativeTooltipProfiles, type readNativeTooltipProps } from '../tooltip/native-tooltip-semantics-driver';

const query = new URLSearchParams(location.search);
const profile = nativeTooltipProfiles.find(value => value === query.get('profile'));
const target = document.getElementById('root');
if (!target || !profile) {
  throw new Error('Missing the native tooltip profile or mount target');
}

const output = document.createElement('output');
output.id = 'native-tooltip-records';
output.hidden = true;
document.body.append(output);
const calls: Record<string, ReturnType<typeof readNativeTooltipProps>> = {};

/** Exposes the last resolved input to each callback without changing the owner's state. */
function onSemantic(layer: string, props: ReturnType<typeof readNativeTooltipProps>) {
  calls[layer] = props;
  output.textContent = JSON.stringify(calls);
}

mount(NativeTooltipSemanticFixture, { target, props: { profile, onSemantic } });
