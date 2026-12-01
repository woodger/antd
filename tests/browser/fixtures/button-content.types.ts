export interface ButtonContentProfile {
  name: string;
  family: 'button' | 'float' | 'float-group' | 'float-back-top' | 'popconfirm';
  variant: 'mixed' | 'flat' | 'empty' | 'number' | 'null-runs' | 'sparse' | 'nan'
    | 'cjk' | 'cjk-one' | 'cjk-gap' | 'cjk-empty' | 'state';
  autoInsertSpace?: boolean;
  type?: 'link';
  href?: string;
  icon?: boolean;
  loading?: 'local' | 'provider';
  badge?: boolean;
  tooltip?: boolean;
  fresh?: boolean;
}
