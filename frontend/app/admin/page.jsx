import { redirect } from 'next/navigation';
import { createHash } from 'node:crypto';
import { adminAccount } from '@/lib/store';
import { AdminPanel } from '@/components/admin-panel';
import './admin.css';
import './studio-select.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Studio administration — KRM Design', robots: { index: false, follow: false } };
export default async function Admin() { const account = await adminAccount(); if (!account) redirect('/admin/login'); const identity = createHash('sha256').update(account.email).digest('hex'); return <AdminPanel identity={identity}/>; }
