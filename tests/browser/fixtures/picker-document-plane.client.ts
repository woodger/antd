import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import PickerDocumentPlaneFixture from './PickerDocumentPlaneFixture.svelte';
import { pickerDocumentCases, pickerDocumentStyle, setPickerDocumentLayout } from '../picker-document-plane-driver';

const name = new URLSearchParams(location.search).get('case');
const profile = pickerDocumentCases.find(entry => entry.name === name);
const target = document.getElementById('picker-document-stage');
if (!target || !profile) throw new Error('Missing the picker document mount target or profile');

const style = document.createElement('style');
style.textContent = pickerDocumentStyle;
document.head.append(style);
setPickerDocumentLayout(profile);
mount(PickerDocumentPlaneFixture, { target, props: { profile } });
