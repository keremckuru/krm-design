'use client';
import { T } from '@/components/preferences';
export default function ErrorPage({reset}){return <main className="section-wrap"><h1><T>Portfolio temporarily unavailable</T></h1><p><T>Please try again shortly. Your saved projects are safe.</T></p><button className="solid-button" onClick={reset}><T>Try again</T></button><p><a href="/"><T>Return home</T></a></p></main>;}
