export interface ModalArrayProfile {
  name: string;
  family: 'modal' | 'confirm' | 'static';
  variant: 'mixed' | 'zero' | 'empty' | 'state' | 'force' | 'provider-close'
    | 'nested-close' | 'provider-icon' | 'footer' | 'footer-zero' | 'footer-false'
    | 'footer-empty' | 'no-footer';
}
