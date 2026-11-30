<script lang="ts" generics="RecordType extends { key: TransferKey } = TransferItem & { key: TransferKey }">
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

<TransferSection {section} children={section.renderList} footer={section.footer} />
