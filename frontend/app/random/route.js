export const dynamic = 'force-dynamic';
import { catalog } from '@/lib/store';
import { redirect } from 'next/navigation';
import { chooseRandomProject } from '@/lib/portfolio-discovery';

export async function GET(request) {
    const projects = await catalog();
    const current=new URL(request.url).searchParams.get('exclude')||'';
    const project=chooseRandomProject(projects,{current});
    redirect(project?'/projects/'+project.slug:'/projects');
}
