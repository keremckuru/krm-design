'use client';
import { T, usePreferences } from '@/components/preferences';
import MediaImage from '@/components/media-image';
import { X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from "date-fns";
import { enUS, tr, es, de, fr, nb, it, pt, nl, hr, sv, da, pl, ja, ko } from 'date-fns/locale';
import { inquiryServices, inquiryBudgets } from '@/lib/studio-content';
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function DesignReference({project,disabled,onRemove}) {
    const {t} = usePreferences();
    const [removed, setRemoved] = useState(false);
    if (!project || removed) return null;

    function remove(event) {
        const form = event.currentTarget.form;
        const url = new URL(window.location.href);
        url.searchParams.delete('project');
        window.history.replaceState(window.history.state, '', url);
        setRemoved(true);
        onRemove?.();
        form.elements.namedItem('name')?.focus();
    }

    return <div className="wide inquiry-reference">
        <input type="hidden" name="referenceSlug" value={project.slug} />
        <a href={'/projects/' + project.slug} target="_blank" rel="noopener noreferrer">
            {project.image && <MediaImage src={project.image} alt="" thumbnailOnly width={64} height={80}/>}
            <span><small>{t('Design reference')}</small><bdi>{project.title}</bdi> ↗</span>
        </a>
        <button type="button" onClick={remove} disabled={disabled}
            title={t('Remove reference')} aria-label={t('Remove reference')}>
            <X size={18} aria-hidden="true"/>
        </button>
    </div>;
}

export function InquiryForm({reference = null,onRemove}) {
    const { t, locale } = usePreferences();
    const dateLocale = {en:enUS,tr,es,de,fr,nb,it,pt,nl,hr,sv,da,pl,ja,ko}[locale] || enUS;
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const [date, setDate] = useState();

    return <form className="inquiry-form" aria-busy={busy}
    onInvalidCapture={event => {
        const field=event.target, v=field.validity;
        if (!v || !field.setCustomValidity) return;
        field.setCustomValidity(t(v.valueMissing ? 'Please complete this field.' : v.typeMismatch ? 'Enter a valid email address.' : v.tooShort ? 'Please enter at least {min} characters.' : v.tooLong ? 'Please use no more than {max} characters.' : 'Please check this field.',{min:field.minLength,max:field.maxLength}));
    }}
    onInputCapture={event => event.target.setCustomValidity?.('')}
    onChangeCapture={event => event.target.setCustomValidity?.('')}
    onSubmit={async (e) => {
        e.preventDefault();
        if (pending.current) return;
        pending.current = true;
        setBusy(true); setStatus(''); const form = e.currentTarget; try {
            const data = Object.fromEntries(new FormData(form));
            const r = await fetch('/api/inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
            if (!r.ok)
                throw new Error();
            setStatus('Your inquiry has been received. Thank you — we’ll review your brief.');
            form.reset();
            setDate(undefined);
        }
        catch {
            setStatus('Unable to send right now. Your details are still here; please try again.');
        }
        finally {
            pending.current = false;
            setBusy(false);
        }
    }}>
        <DesignReference key={reference?.slug} onRemove={onRemove} project={reference} disabled={busy} />
        <label><T>{"Your name"}</T><input name="name" required minLength={2} maxLength={120} /></label><label><T>{"Email"}</T><input name="email" type="email" required /></label><label><T>{"Club / company"}</T><input name="company" maxLength={150} /></label><label><T>{"What do you need?"}</T><Select name="service" required><SelectTrigger aria-label={t("What do you need?")} className="w-full"><SelectValue placeholder={t("Select service")} /></SelectTrigger><SelectContent>{inquiryServices.map(({id,label})=><SelectItem key={id} value={id}><T>{label}</T></SelectItem>)}</SelectContent></Select></label><label><T>{"Budget"}</T><Select name="budget" required><SelectTrigger aria-label={t("Budget")} className="w-full"><SelectValue placeholder={t("Select a range")} /></SelectTrigger><SelectContent>{inquiryBudgets.map(value=><SelectItem key={value} value={value}><T>{value}</T></SelectItem>)}</SelectContent></Select></label><label><T>{"Preferred deadline"}</T><input type="hidden" name="deadline" value={date ? format(date, 'yyyy-MM-dd') : ''} /><Popover><PopoverTrigger asChild><button type="button" aria-label={t("Preferred deadline")} className={`font-normal ${!date ? 'text-muted-foreground' : ''}`} style={{ width: '100%', justifyContent: 'space-between', background: 'transparent', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: '8px', padding: '10px 14px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}><div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}><CalendarIcon className="size-4 opacity-50" />{date ? format(date, "PPP", {locale:dateLocale}) : <span>{t("Pick a date")}</span>}</div></button></PopoverTrigger><PopoverContent className="w-auto p-0 border-[var(--line)] bg-[var(--paper)]" align="start"><Calendar locale={dateLocale} formatters={{formatMonthDropdown: date => format(date,'LLL',{locale:dateLocale})}} labels={{labelNext:()=>t('Next month'),labelPrevious:()=>t('Previous month'),labelDayButton:date=>format(date,'PPPP',{locale:dateLocale})}} mode="single" selected={date} onSelect={setDate} initialFocus /></PopoverContent></Popover></label><label className="wide"><T>{"Tell me about the project"}</T><textarea name="message" required minLength={20} maxLength={8000} rows={5} placeholder={t("The idea, the audience, the deliverables. Reference links are welcome.")} /></label><label className="honeypot" aria-hidden="true"><T>{"Website"}</T><input name="website" tabIndex={-1} autoComplete="off" /></label><p className="wide small-note"><T>{"Your details are used only to review and respond to this inquiry."}</T></p><button className="solid-button wide" disabled={busy}>{t(busy ? 'Sending…' : 'Send project inquiry ')} <span className="arrow-icon">↗</span></button><p role="status" className="wide">{t(status)}</p></form>;
}
