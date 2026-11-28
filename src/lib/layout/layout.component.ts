import LayoutRoot from './Layout.svelte';
import Header from './LayoutHeader.svelte';
import Footer from './LayoutFooter.svelte';
import Content from './LayoutContent.svelte';
import Sider from './LayoutSider.svelte';

const Layout: typeof LayoutRoot & {
  Header: typeof Header;
  Footer: typeof Footer;
  Content: typeof Content;
  Sider: typeof Sider;
} = Object.assign(LayoutRoot, { Header, Footer, Content, Sider });
type Layout = LayoutRoot;

export default Layout;
