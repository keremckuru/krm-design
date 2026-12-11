import { pageMetadata } from '@/lib/page-metadata';
export async function generateMetadata() {
    return {...await pageMetadata('/admin/login','Sign in','Verify credentials to grant administrative access.'),robots:{index:false,follow:false}};
}
export default function LoginLayout({children}) { return children; }
