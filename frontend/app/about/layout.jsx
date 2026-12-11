import { pageMetadata } from '@/lib/page-metadata';
export const generateMetadata = () => pageMetadata('/about','About','Studio / About');
export default function AboutLayout({children}) { return children; }
