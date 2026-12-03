import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import TreeLoadOwnerFixture from './TreeLoadOwnerFixture.svelte';
import { treeLoadWidgets } from '../tree/tree-load-owner-driver';

const selected = new URLSearchParams(location.search).get('widget');
const widget = treeLoadWidgets.find(entry => entry === selected);
const target = document.getElementById('app');
if (!widget || !target) throw new Error('Missing tree load widget or mount element');

mount(TreeLoadOwnerFixture, { target, props: { widget } });
