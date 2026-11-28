<script lang="ts" generics="RecordType extends { key: TransferKey } = TransferItem & { key: TransferKey }">
  import TransferSection from './TransferSection.svelte';
  import type {
    TransferItem, TransferKey, TransferListComponentProps, TransferListProps
  } from './transfer.types';

  let {
    disabled = false,
    dataSource = [],
    titleText = '',
    ...props
  }: TransferListComponentProps<RecordType> = $props();
  let section: TransferListProps<RecordType> = $derived({ ...props, dataSource, titleText, disabled });
  let style = $derived([section.style, section.styles.section].filter(Boolean).join(';') || undefined);
</script>

<TransferSection {section} {style} children={section.renderList} footer={section.footer} />
