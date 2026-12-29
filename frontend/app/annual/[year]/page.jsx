import {notFound} from 'next/navigation';
import {backendBase} from '@/lib/backend';
import AnnualReader from '@/components/annual-reader';

export const dynamic='force-dynamic';
export async function generateMetadata({params}){
  const {year}=await params;
  return {title:year+' — A Year in Design / KRM Design'};
}
export default async function Page({params}){
  const {year}=await params;
  if(!/^[1-9]\d{3}$/.test(year))notFound();
  const res=await fetch(backendBase()+'/api/annual/'+year,{cache:'no-store',signal:AbortSignal.timeout(27000)});
  if(res.status===404)notFound();
  if(!res.ok)throw Error('Annual unavailable');
  return <AnnualReader report={await res.json()}/>;
}
