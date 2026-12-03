import '@woodger/antd/styles.css';
import { mount } from 'svelte';
import UploadBatchOwnerFixture from './UploadBatchOwnerFixture.svelte';
import { uploadBatchOwnerCases } from '../upload/upload-batch-owner-driver';

const id = new URLSearchParams(location.search).get('sample');
const sample = uploadBatchOwnerCases.find(entry => entry.id === id);
const target = document.getElementById('app');
if (!sample || !target) throw new Error('Missing upload batch sample or mount element');

mount(UploadBatchOwnerFixture, { target, props: { sample } });
