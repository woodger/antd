export interface NoticeArrayProfile {
  name: string;
  family: 'message' | 'notification';
  variant: 'open' | 'typed' | 'typed-options' | 'zero' | 'empty' | 'update' | 'app'
    | 'mixed' | 'provider' | 'holder' | 'closable';
}
