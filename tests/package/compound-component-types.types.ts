import { expectTypeOf } from 'vitest';
import type {
  Cascader, CascaderPanelProps, DirectoryTreeProps, Form, FormComponentProps, GetProps, TimePicker,
  TimeRangePicker, Transfer, TransferKey, TransferListComponentProps, TransferListProps,
  TransferOperationProps, TransferProps, TransferSearchProps, Tree, Upload, UploadDraggerProps,
  useFormItemStatus, CascaderPanel, FormItem, DirectoryTree, UploadDragger, TransferList,
  TransferSearch, TransferOperation
} from '@woodger/antd';

type Site = { value: number; label: string };
type DirectoryNode = { key: string; title: string; path: string };
type FormFields = { name: string };
type TransferRecord = { key: bigint; name: string; };
type UploadResponse = { url: string };

expectTypeOf<Cascader<Site, true>>().toEqualTypeOf<InstanceType<typeof Cascader<Site, true>>>();
expectTypeOf<GetProps<typeof CascaderPanel<Site, true>>>()
  .toEqualTypeOf<CascaderPanelProps<Site, true>>();
expectTypeOf<Form<FormFields>>().toEqualTypeOf<InstanceType<typeof Form<FormFields>>>();
expectTypeOf<GetProps<typeof Form<FormFields>>>().toEqualTypeOf<FormComponentProps<FormFields>>();
expectTypeOf<typeof FormItem.useStatus>().toEqualTypeOf<typeof useFormItemStatus>();
expectTypeOf<Tree<DirectoryNode>>().toEqualTypeOf<InstanceType<typeof Tree<DirectoryNode>>>();
expectTypeOf<GetProps<typeof DirectoryTree<DirectoryNode>>>()
  .toEqualTypeOf<DirectoryTreeProps<DirectoryNode>>();
expectTypeOf<Upload<UploadResponse>>().toEqualTypeOf<InstanceType<typeof Upload<UploadResponse>>>();
expectTypeOf<GetProps<typeof UploadDragger<UploadResponse>>>()
  .toEqualTypeOf<UploadDraggerProps<UploadResponse>>();
expectTypeOf<Extract<keyof typeof TimePicker, 'RangePicker'>>().toBeNever();
expectTypeOf<typeof TimeRangePicker>().toBeFunction();
expectTypeOf<Transfer<Site>>().toEqualTypeOf<InstanceType<typeof Transfer<Site>>>();
expectTypeOf<GetProps<typeof Transfer<Site>>>().toEqualTypeOf<TransferProps<Site>>();
expectTypeOf<GetProps<typeof TransferList<TransferRecord>>>()
  .toEqualTypeOf<TransferListComponentProps<TransferRecord>>();
expectTypeOf<TransferListComponentProps['dataSource'][number]['key']>().toEqualTypeOf<TransferKey>();
expectTypeOf<GetProps<typeof TransferSearch>>().toEqualTypeOf<TransferSearchProps>();
expectTypeOf<GetProps<typeof TransferOperation>>().toEqualTypeOf<TransferOperationProps>();
expectTypeOf<TransferListProps<Site>['disabled']>().toEqualTypeOf<boolean>();
