'use client';
import {useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronLeft,ChevronRight,Images,Layers,Mail,Minus,Plus,Search,Shirt,X} from 'lucide-react';
import {usePreferences} from './preferences';
import MediaImage from './media-image';
import {InquiryForm} from './inquiry-form';
import {quoteCopy} from '../lib/quote-copy.js';
import {clients,imageCounts,initialBrief,serviceFor,briefPayload} from '../lib/quote-brief.js';
import {inquiryBudgets,inquiryServiceLabel,services} from '../lib/studio-content.js';
import './quote-builder.css';

function Choice({active,onClick,icon:Icon,title,description}) {
    return <button type="button" className="qb-choice" aria-pressed={active} onClick={onClick}>
        <Icon size={25} strokeWidth={1.5} aria-hidden="true"/>
        <span><strong>{title}</strong><small>{description}</small></span>
        <i aria-hidden="true">{active && <Check size={14} strokeWidth={2.5}/>}</i>
    </button>;
}

function Options({label,items,value,onChange}) {
    return <fieldset className="qb-options">
        <legend>{label}</legend>
        <div>{items.map(([id,text])=><button key={id} type="button" aria-pressed={id===value}
            onClick={()=>onChange(id)}>{text}</button>)}</div>
    </fieldset>;
}

function ReferencePicker({projects,reference,select,copy,t}) {
    const [query,search]=useState('');
    const [page,setPage]=useState(0);
    const matches=projects.filter(p=>(p.title+' '+p.team).toLowerCase().includes(query.toLowerCase().trim()));
    const pages=Math.ceil(matches.length/4);
    if (!projects.length) return null;
    return <section className="qb-picker">
        <label><span>{t('Design reference')} · {copy.optional}</span>
            <span className="qb-search"><Search size={17}/><input type="search" placeholder={t('Search projects')}
                value={query} onChange={e=>{search(e.target.value);setPage(0);}}/></span>
        </label>
        <div className="qb-thumbs">{matches.slice(page*4,page*4+4).map(p=>{
            const selected=reference?.slug===p.slug;
            return <button key={p.slug} type="button" aria-pressed={selected} onClick={()=>select(selected?null:p)}
                title={p.title} aria-label={p.title}>
                {p.image && <MediaImage alt="" thumbnailOnly src={p.image} width={144} height={160}/>}
                {selected && <Check size={18}/>}<span>{p.title}</span>
            </button>;
        })}</div>
        {!matches.length && <small role="status">{t('No projects match these filters.')}</small>}
        {pages>1 && <div className="qb-pages">
            <button type="button" disabled={!page} aria-label={t('Previous page')} onClick={()=>setPage(page-1)}><ChevronLeft size={18}/></button>
            <span dir="ltr" aria-live="polite">{page+1} / {pages}</span>
            <button type="button" disabled={page+1>=pages} aria-label={t('Next page')} onClick={()=>setPage(page+1)}><ChevronRight size={18}/></button>
        </div>}
    </section>;
}

export function QuoteBuilder({projects,reference:initialReference,email,quick}) {
    const {locale,t,ready}=usePreferences(),copy=quoteCopy(locale);
    const [reference,setReference]=useState(initialReference);
    const [short,setShort]=useState(quick);
    const [openedShort,openShort]=useState(quick);
    function toggleForm(){
        openShort(true);
        setShort(!short);
    }
    const [step,setStep]=useState(0),[draft,setDraft]=useState(initialBrief);
    const [busy,setBusy]=useState(false),[error,setError]=useState('');
    const [preview,setPreview]=useState(0);
    const dateInput=useRef(null),submitting=useRef(false),root=useRef(null),heading=useRef(null);
    const photo=reference||projects[preview];
    const service=serviceFor(draft),serviceName=t(inquiryServiceLabel(service));
    const audience={club:t('Club'),brand:copy.brand,esports:'Esports',individual:copy.individual};
    const patch=fields=>setDraft(prev=>({...prev,...fields}));
    const field=key=>({name:key,value:draft[key],onChange:e=>patch({[key]:e.target.value})});
    const move=next=>{
        if(step===2 && next===3 && !dateInput.current?.reportValidity())return;
        setStep(next);setError('');
        requestAnimationFrame(()=>{
            root.current?.scrollIntoView({block:'start',behavior:'instant'});
            heading.current?.focus({preventScroll:true});
        });
    };
    function select(project){
        setReference(project);
        const url=new URL(window.location.href);
        if(project) url.searchParams.set('project',project.slug);
        else url.searchParams.delete('project');
        window.history.replaceState(window.history.state,'',url);
    }
    const steps=[t('What do you need?'),copy.scope,copy.direction,copy.review];
    const imageSummary=copy.images+' · '+draft.images;
    const reviewRows=[
        [copy.who,audience[draft.client]],
        [serviceName,draft.visual?imageSummary:draft.designs+' × '+t('Original football jersey design')+(draft.production?' · '+t(services[1].items[0]):'')+(draft.campaign?' · '+t(services[2].items[2]):'')],
        [copy.speed,[copy[draft.timing],draft.deadline].filter(Boolean).join(' · ')],
        [t('Budget'),t(draft.budget)]
    ];
    const qtyOK=Number.isInteger(Number(draft.designs)) && draft.designs>=1 && draft.designs<=100;
    async function send(event){
        event.preventDefault();
        if(submitting.current||step!==3)return;
        const form=event.currentTarget;
        const data=briefPayload(draft,reference,form.elements.website.value);
        if(data.name.length<2 || data.message.length<20){
            setError(t('Please enter at least {min} characters.',{min:data.name.length<2?2:20}));
            form.elements.namedItem(data.name.length<2?'name':'message').focus();
            return;
        }
        submitting.current=true;setBusy(true);setError('');
        try{
            const response=await fetch('/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
            if (!response.ok || (await response.json()).ok!==true) throw Error();
            setDraft(initialBrief());
            move(4);
        }catch{
            setError(t('Unable to send right now. Your details are still here; please try again.'));
        }finally{submitting.current=false;setBusy(false);}
    }
    const count=draft.visual?draft.images:draft.designs;
    const label=draft.visual?copy.images:copy.designs;
    const adjust=delta=>patch({designs:Math.max(1,Math.min(100,(Number(draft.designs)||0)+delta))});
    return <section ref={root} inert={!ready} className="qb" aria-label={t('Start a project')}>
        <aside className="qb-art" data-empty={!photo?.image}>
            {photo?.image && <MediaImage className="qb-cover" src={photo.image} alt="" width={1100} height={1350} priority/>}
            {photo && <div className="qb-caption">
                <div><small>{reference?t('Design reference'):t('Portfolio')}</small>
                    <a target="_blank" rel="noopener noreferrer" href={'/projects/'+photo.slug}><bdi>{photo.title}</bdi> ↗</a>
                </div>
                <div className="qb-tools">
                    {!reference && projects.length>1 && <>
                        <button type="button" aria-label={t('Previous project')} onClick={()=>setPreview((preview+projects.length-1)%projects.length)}><ChevronLeft size={19}/></button>
                        <button type="button" aria-label={t('Next project')} onClick={()=>setPreview((preview+1)%projects.length)}><ChevronRight size={19}/></button>
                    </>}
                    {step!==4 && !short && <button type="button" className="qb-pin" disabled={busy} title={reference?t('Remove reference'):copy.pick}
                        aria-label={reference?t('Remove reference'):copy.pick} onClick={()=>select(reference?null:photo)}>
                        {reference?<X size={18}/>:<Plus size={19}/>}
                    </button>}
                </div>
            </div>}
        </aside>
        <div className="qb-panel">
            <div className="qb-top">
                <span>{t('Start a project')}</span>
                {step!==4 && <button type="button" className="qb-link" disabled={busy} onClick={toggleForm}>
                    {short?copy.brief:copy.quick} <span aria-hidden="true">↗</span>
                </button>}
            </div>
            <div hidden={!short} className="qb-quick">
                <h1>{t('Let’s')} <em>{t('talk.')}</em></h1>
                {openedShort && <InquiryForm reference={reference} onRemove={()=>select(null)}/>}
            </div>
            {!short && step<4 && <>
                <div className="qb-progress" dir="ltr">
                    {steps.map((_,i)=><i key={i} data-active={i<=step}/>)}<span>0{step+1} / 04</span>
                </div>
                <h1 ref={heading} tabIndex={-1}>{steps[step]}</h1>
                <div key={step} className="qb-step">
                    {step===0 && <>
                        <Options label={copy.who} items={clients.map(id=>[id,audience[id]])}
                            value={draft.client} onChange={client=>patch({client})}/>
                        <div className="qb-choices">
                            <Choice icon={Shirt} active={!draft.visual} title={copy.newKit} description={t(services[0].items[0])+' · CLO 3D'} onClick={()=>patch({visual:false})}/>
                            <Choice icon={Images} active={draft.visual} title={copy.existing} description={t('AI-assisted campaign visualization')} onClick={()=>patch({visual:true})}/>
                        </div>
                        <button className="qb-link" type="button" onClick={toggleForm}>{t('Something Else')} ↗</button>
                    </>}
                    {step===1 && <>
                        {draft.visual ? <>
                            <Options label={label} value={count} items={imageCounts.map(n=>[n,n])} onChange={images=>patch({images})}/>
                            <p>{t('AI-assisted campaign visualization is also available as a standalone inquiry for existing jersey designs.')}</p>
                        </> : <>
                            <div className="qb-count"><label htmlFor="qb-quantity">{label}</label>
                                <div>
                                    <button type="button" disabled={count<=1} aria-label={label+' −'} onClick={()=>adjust(-1)}><Minus size={16}/></button>
                                    <input id="qb-quantity" type="number" inputMode="numeric" value={count} min="1" max="100" required
                                        onChange={e=>patch({designs:e.target.value})} aria-invalid={!qtyOK}/>
                                    <button type="button" disabled={count>=100} aria-label={label+' +'} onClick={()=>adjust(1)}><Plus size={16}/></button>
                                </div>
                            </div>
                            {!qtyOK && <small role="alert">{label} · 1–100</small>}
                            <p className="qb-included"><Check size={16}/>{t(services[0].items[2])} · {t(services[0].items[4])}</p>
                            <div className="qb-choices">
                                <Choice icon={Layers} title={t(services[1].items[0])} description={t(services[1].items[1])} active={draft.production} onClick={()=>patch({production:!draft.production})}/>
                                <Choice icon={Images} title={t(services[2].items[0])} description={t(services[2].items[2])} active={draft.campaign} onClick={()=>patch({campaign:!draft.campaign})}/>
                            </div>
                        </>}
                        <div className="qb-package" aria-live="polite"><span>{serviceName}</span><strong>{draft.visual?imageSummary:'× '+count}</strong></div>
                    </>}
                    {step===2 && <>
                        <Options label={copy.speed} items={['flexible','standard','priority'].map(id=>[id,copy[id]])} value={draft.timing} onChange={timing=>patch({timing})}/>
                        {draft.timing==='priority' && <small>{t('Priority delivery, subject to availability')}</small>}
                        <div className="qb-fields">
                            <label>{t('Preferred deadline')} · {copy.optional}<input ref={dateInput} type="date" min={new Date().toLocaleDateString('sv-SE')} {...field('deadline')} max="9999-12-31"/></label>
                            <label>{t('Budget')}<select {...field('budget')}>{inquiryBudgets.map(v=><option key={v} value={v}>{t(v)}</option>)}</select></label>
                        </div>
                        <ReferencePicker projects={projects} reference={reference} select={select} copy={copy} t={t}/>
                    </>}
                    {step===3 && <>
                        <div className="qb-summary">
                            {reviewRows.map(([key,value],i)=><button key={i} disabled={busy} type="button" onClick={()=>move(Math.min(i,2))}>
                                <span><small>{key}</small>{value}</span><u>{copy.edit}</u>
                            </button>)}
                            {reference && <button type="button" disabled={busy} onClick={()=>move(2)}>
                                <span><small>{t('Design reference')}</small><bdi>{reference.title}</bdi></span><u>{copy.edit}</u>
                            </button>}
                        </div>
                        <form onSubmit={send} aria-busy={busy} className="qb-submit">
                            <fieldset disabled={busy}>
                                <div className="qb-fields">
                                    <label>{t('Your name')}<input autoComplete="name" required minLength={2} maxLength={120} {...field('name')}/></label>
                                    <label>{t('Email')}<input type="email" autoComplete="email" required maxLength={200} {...field('email')}/></label>
                                </div>
                                <label>{t('Club / company')} · {copy.optional}<input autoComplete="organization" maxLength={150} {...field('company')}/></label>
                                <label>{t('Tell me about the project')}<textarea required minLength={20} maxLength={8000} rows={4} placeholder={t('The idea, the audience, the deliverables. Reference links are welcome.')} {...field('message')}/></label>
                                <small>{copy.minimum} · {draft.message.trim().length} / 8000</small>
                                <input className="honeypot" aria-hidden="true" name="website" tabIndex={-1} autoComplete="off"/>
                                <small>{t('Your details are used only to review and respond to this inquiry.')}</small>
                            </fieldset>
                            {error && <p role="alert">{error}</p>}
                            <div className="qb-nav">
                                <button type="button" disabled={busy} onClick={()=>move(2)}><ArrowLeft size={18}/>{copy.back}</button>
                                <button type="submit" className="qb-primary" disabled={busy}>{busy?t('Sending…'):t('Send project inquiry ')} ↗</button>
                            </div>
                        </form>
                    </>}
                </div>
                {step<3 && <div className="qb-nav">
                    {step>0 && <button type="button" onClick={()=>move(step-1)}><ArrowLeft size={18}/>{copy.back}</button>}
                    <button type="button" className="qb-primary" disabled={step===1&&!draft.visual&&!qtyOK} onClick={()=>move(step+1)}>
                        {copy.next}<ArrowRight size={19}/>
                    </button>
                </div>}
            </>}
            {!short && step===4 && <div className="qb-success" role="status">
                <Check size={40}/><h1 ref={heading} tabIndex={-1}>{t('Your inquiry has been received. Thank you — we’ll review your brief.')}</h1>
                <button className="qb-primary" type="button" onClick={()=>{select(null);openShort(false);move(0);}}>{copy.again} ↗</button>
            </div>}
            <div className="qb-meta">
                <a href="/info">{t('How we work together ↗')}</a>
                {email && <a href={'mailto:'+email}><Mail size={15}/>{email}</a>}
            </div>
        </div>
    </section>;
}
