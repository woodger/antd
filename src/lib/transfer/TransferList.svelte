<script lang="ts" generics="RecordType extends { key: TransferKey } = TransferItem & { key: TransferKey }">
  import '../style/base.css';
  import './transfer.css';
  import TransferSection from './TransferSection.svelte';
  import type {
    TransferItem, TransferKey, TransferListComponentProps, TransferSectionInput
  } from './transfer.types';

  let {
    disabled = false,
    dataSource = [],
    titleText = '',
    ...props
  }: TransferListComponentProps<RecordType> = $props();
  let section: TransferSectionInput<RecordType> = $derived({
    ...props, dataSource, titleText, disabled
  });
</script>

<TransferSection {section} />
