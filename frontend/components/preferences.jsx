'use client';
import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import {createThemeController} from '@/lib/theme-controller';
import {dayColorStyles} from '@/lib/day-color';
import { useRouter } from 'next/navigation';
import { translate, locales } from '@/lib/translations';
import {textDirection} from '@/lib/locale-registry';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
const Context = createContext({ locale: 'en', theme: 'light', setLocale: (_v) => { }, toggleTheme: (_x, _y) => { }, changing: false, ready: false });
export function Preferences({ children, initialLocale, initialTheme }) {
    const router = useRouter();
    const [locale, setLanguage] = useState(initialLocale), [theme, setTheme] = useState(initialTheme);
    const controller = useRef(null);
    const [ready, setReady] = useState(false);
    useEffect(() => { setReady(true) }, []);
    function setLocale(value) { if (!locales.some(([code])=>code===value)) return; setLanguage(value); document.documentElement.lang = value; document.documentElement.dir = textDirection(value); document.cookie = `krm-language=${value}; Path=/; Max-Age=31536000; SameSite=Lax`; router.refresh(); }
    const getController=useCallback(()=>{
        if(!controller.current)controller.current=createThemeController({
            initialTheme,root:document.documentElement,storage:()=>localStorage,
            writeCookie:value=>{document.cookie=`krm-theme=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;},
            publish:setTheme,colorStyles:dayColorStyles
        });
        return controller.current;
    },[initialTheme]);
    const toggleTheme=useCallback(()=>getController().toggleStandard(),[getController]);
    const setColorTheme=useCallback(enabled=>getController().setColor(enabled),[getController]);
    const toggleColorTheme=useCallback(()=>getController().toggleColor(),[getController]);
    const syncTheme=useCallback(value=>getController().apply(value),[getController]);
    return <Context.Provider value={{locale,theme,syncTheme,setColorTheme,toggleColorTheme,setLocale,toggleTheme,changing:false,ready}}>{children}</Context.Provider>;
}
export function usePreferences() { const context = useContext(Context); return { ...context, t: (s, values) => translate(s, context.locale, values) }; }
export function T({ children, values }) { const { t } = usePreferences(); return <>{typeof children === 'string' ? t(children, values) : children}</>; }
export function PreferenceControls() { const { locale, setLocale, theme, toggleTheme, changing, t } = usePreferences(); return <div className="preference-controls"><div className="language-control"><span className="sr-only">{t('Language')}</span><Select value={locale} onValueChange={setLocale} dir={textDirection(locale)}><SelectTrigger aria-label={t('Language')} className="language-select-trigger"><SelectValue placeholder={t("Language")} /></SelectTrigger><SelectContent className="language-menu">{locales.map(([code, name]) => <SelectItem key={code} value={code}><span lang={code} dir={textDirection(code)}>{name}</span></SelectItem>)}</SelectContent></Select></div><button className="theme-toggle" disabled={changing} aria-label={t(theme === 'light' ? 'Dark mode' : 'Light mode')} title={t(theme === 'light' ? 'Dark mode' : 'Light mode')} aria-pressed={theme === 'dark'} onClick={e => { const b = e.currentTarget.getBoundingClientRect(); toggleTheme(b.left + b.width / 2, b.top + b.height / 2); }}>{theme === 'light' ? <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg> : <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" /></svg>}<span className="sr-only">{t(theme === 'light' ? 'Dark mode' : 'Light mode')}</span></button></div>; }
