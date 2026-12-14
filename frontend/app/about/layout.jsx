import { pageMetadata } from '@/lib/page-metadata';
import {aboutMaster} from '@/lib/about-content';
export const generateMetadata = () => pageMetadata('/about','About',aboutMaster.introduction);
export default function AboutLayout({children}) { return children; }
