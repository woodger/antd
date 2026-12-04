import '@woodger/antd/styles.css';
import { hydrate } from 'svelte';
import ButtonContentCase from './ButtonContentCase.svelte';
import ButtonSpacingFixture from './ButtonSpacingFixture.svelte';
import reference from './ant-design-button-content-reference.json';
import type { ButtonContentProfile } from './button-content.types';

const target = document.getElementById('root');
const name = new URLSearchParams(location.search).get('sample');
const sample = reference.cases.find(item => item.name === name) as ButtonContentProfile | undefined;
if (!target || (!sample && name !== 'button-composed-caption')) {
  throw new Error('Missing button content hydration fixture');
}

target.addEventListener('hydrate-button-content', () => {
  if (sample) hydrate(ButtonContentCase, { target, props: { sample }, recover: false });
  else hydrate(ButtonSpacingFixture, { target, recover: false });
  target.dataset.hydrated = 'true';
}, { once: true });
target.dataset.hydrationReady = 'true';
