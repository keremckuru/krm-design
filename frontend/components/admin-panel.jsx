'use client';
import AnnualEditor from './annual-editor';
import RightsEditor from './rights-editor';
import {rightsCopy} from '../lib/acquisition-copy.js';
import {canAcquire} from '../lib/acquisition.js';
import BusinessStudio,{useBusiness} from './business-studio';
import {commissionDraft,events,unreadCount} from '../lib/business-studio.js';
import {HealthCenter} from './content-intelligence';
import {issues,reviewArchive,nextIssue} from '../lib/content-intelligence.js';
import {collectionRecords,collectionRecord} from '../lib/collection-studio.js';
import SocialStudio from './social-studio';
import {ListChecks,Pencil,Camera} from 'lucide-react';
import {StudioBar,StudioDialog} from './studio-tools';
import {editorChange,freshHistory,nextDraft,readWorkspace,sortedFiles} from '../lib/studio-tools.js';
import SeasonalStudio from './seasonal-studio';
import PublicationCalendar from './publication-calendar';
import {istanbulPublicationTime,validPublicationTime} from '../lib/publication-schedule';
import { LayoutDashboard, FolderOpen, CalendarDays, ChartNoAxesCombined, Mail, Settings, Languages, Database, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, Layers } from 'lucide-react';
import './studio-workspace.css';
import { approvedTermsText, termsMarker } from '@/lib/studio-content';
import PaletteEditor from './creative/palette-editor';
import {paletteInputValid} from '../lib/palette-colours';
import ProjectContentEditor from './project-content-editor';
import {useDraftRecovery} from './use-draft-recovery';
import {restoreRecovery} from '../lib/draft-recovery';
import {projectDeparture,hasPendingEdits,editorSnapshot} from '../lib/unsaved-protection.js';
import TranslationCoverage from './translation-coverage';
import {designYear,validDesignDate} from '../lib/design-date';
import ProjectDescription from './project-description';
import AdminAnalytics from './admin-analytics';
import GalleryRotation from './gallery-rotation';
import HomepageHeroSettings from './homepage-hero-settings';
import CollectionStudio from './collection-studio';
import {ArchiveStatistics,ProjectStorageInfo,useArchiveStatistics} from './archive-statistics';
import {instagramPostUrl,projectImageSources} from '../../backend/src/project-content';
import {validHex} from '@/lib/creative';
import './creative/creative.css';
import { uploadArtwork, downloadOriginal } from '../lib/transfers.js';
import { optimizeArtwork } from '../lib/optimize-artwork.js';
import Image from 'next/image';
import { mediaThumbnailUrl } from '@/lib/media';
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useReducer } from 'react';
import {sortLabels} from '@/lib/portfolio-discovery';
import { archiveProjects } from '../lib/admin-archive';
import {AdminLanguageProvider, AdminControls, T, useAdminPreferences as usePreferences} from './admin-language';
import ProjectReadiness from './project-readiness';
import BrandEditor from './brand-editor';
import KitCollectionEditor from './kit-collection-editor';
import RenderViewEditor from './render-view-editor';
import {setRenderSide} from '../lib/render-views';
import {kitCollectionError} from '../lib/kit-collections';
import TeamSuggestionField from './team-suggestion-field';
import {buildTeamSuggestions,selectTeamSuggestion} from '../lib/team-suggestions';
import {brandOptions,brandIdentityError,brandDisplay,normalizeBrandIdentity} from '../lib/brand-identity';
import SeasonalUpcoming from './seasonal-upcoming';
async function readResponse(r) { const data = await r.json(); if (!r.ok) throw new Error(data.error || 'Request failed.'); return data; }
const fingerprint = value => JSON.stringify(Object.fromEntries(Object.entries(value).filter(([key]) => !['order', 'updated', 'revision'].includes(key))));
const blank = { slug: '', title: '', team: '', country: 'Türkiye', kind: 'Club', brand: '', year: '2026', description: '', images: [], status: 'Concept', published: false, featured: false };
const adminSections = [['Overview','Overview',LayoutDashboard],['Projects','Projects',FolderOpen],['Collections','Collections',Layers],['Seasonal Editions','Seasonal Editions',CalendarDays],['Analytics','Analytics',ChartNoAxesCombined],['Inquiries','Inbox',Mail],['Settings','Website Settings',Settings],['Translations','Translations',Languages],['Statistics','Storage & System',Database],['Health','Content health',ListChecks],['Social','Instagram Studio',Camera]];
export function AdminPanel(props){return <AdminLanguageProvider><AdminWorkspace {...props}/></AdminLanguageProvider>}
function AdminWorkspace({identity}) {
    const statistics=useArchiveStatistics();
    const [history,dispatch]=useReducer(editorChange,blank,freshHistory);
    const p=history.value;
    const [tool,setTool]=useState(null),[quickUndo,setQuickUndo]=useState(null);
    const [issue,setIssue]=useState('all'),[scan,setScan]=useState(null),[queue,setQueue]=useState(null);
    const [collectionId,setCollectionId]=useState('');
    const [ready,setReady]=useState(false);
    const workspaceKey='krm-projects:'+identity;
    const resume=useRef(null),resumeScroll=useRef(false),touched=useRef(false);
    const projectScroll=useRef(0),openSections=useRef([]);
    function setP(value){
        touched.current=true;
        const field=document.activeElement;
        const input=field?.matches('textarea,input:not([type]),input[type=text],input[type=url],input[type=number]')?field:null;
        dispatch({type:'edit',value,time:Date.now(),input});
    }
    function resetProject(value){
        touched.current=true;
        dispatch({type:'reset',value});
    }
    const saveLock = useRef(false), uploadLock = useRef(false), uploadedFiles = useRef(new Map()), revealSlug = useRef('');
    const sidebarRef = useRef(null), sidebarScroll = useRef(0), allowExit = useRef(false);
    const [sort, setSort] = useState('Portfolio order'), [collapsed, setCollapsed] = useState(false), [saving, setSaving] = useState(false), [saveState, setSaveState] = useState('');
    const [uploadState, setUploadState] = useState(null), [failedUploads, setFailedUploads] = useState(null);
    const { t,locale } = usePreferences();
    const imageDrag = useRef(null);
    const [saved, setSaved] = useState(fingerprint({ ...blank })), [trash, setTrash] = useState([]), [orderRevision, setOrderRevision] = useState(1), [settingsReady, setSettingsReady] = useState(false), [savedSettings, setSavedSettings] = useState('');
    function canLeaveProject() {
        const result=projectDeparture({dirty:projectDirty,pendingUploads,confirm:message=>window.confirm(t(message)),persist:recovery.persist});
        if(result==='storage-unavailable')setMsg(t('Local recovery could not be saved. Save the project or explicitly discard the editor changes before switching.'));
        return result==='leave';
    }
    function choose(item) {
        if(busy||saveLock.current||uploadLock.current)return false;
        if((item.slug||'')===original&&(original||projectDirty||pendingUploads))return true;
        if(!canLeaveProject())return false;
        setQueue(null);resetProject({...item});setOriginal(item.slug||'');setSaved(fingerprint(item));setSaveState('');
        uploadedFiles.current.clear();setFailedUploads(null);setUploadState(null);return true;
    }
    function discardEditor(){
        if(busy||saveLock.current||uploadLock.current||!hasPendingEdits(projectDirty,false,pendingUploads))return;
        if(!window.confirm(t('Discard current editor changes and pending uploads?')))return;
        recovery.discard({suppress:true});resetProject(editorSnapshot(saved,p));setSaveState('');
        uploadedFiles.current.clear();setFailedUploads(null);setUploadState(null);
    }
    async function loadTrash() { try { setTrash(await readResponse(await fetch('/api/projects?trash=1'))); } catch (error) { setMsg(error.message); } }
    const projectDrag = useRef(null);
    const [original, setOriginal] = useState('');
    const [searchQ, setSearchQ] = useState('');
    const [filterCategory, setFilterCategory] = useState('All');
    const [filterStatus, setFilterStatus] = useState('All');
    const [selected, setSelected] = useState(new Set());
    const [list, setList] = useState([]), [tab, selectTab] = useState('Overview'), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [settings, setSettings] = useState({ email: '', terms: '' });
    const [socialDirty,setSocialDirty]=useState(false);
    const business=useBusiness();
    const unread=unreadCount(business.rows);
    const due=events(business.rows).filter(e=>e.date<=business.today).length;
    const teamSuggestions=useMemo(()=>buildTeamSuggestions(list),[list]);
    useEffect(()=>{if(!['Inquiry deleted.','Inquiry already removed.','Settings saved.','Project published.','Draft saved.','Project URL copied.','Project order saved.','Restored as draft.'].includes(msg))return;const timer=setTimeout(()=>setMsg(current=>current===msg?'':current),5000);return()=>clearTimeout(timer)},[msg]);
    const [initialEdition,setInitialEdition]=useState('christmas');
    const [compactNav,setCompactNav]=useState(false),[advancedMode,setAdvancedMode]=useState(false),[showFilters,setShowFilters]=useState(false);
    const [commandOpen,setCommandOpen]=useState(false),[commandQuery,setCommandQuery]=useState('');
    const commandRef=useRef(null);
    const sections = adminSections.map(([id,name,Icon])=>[id,id==='Health'&&locale==='tr'?'İçerik sağlığı':t(name),Icon]);
    const reviews=useMemo(()=>tab==='Health'||queue?reviewArchive(list,scan?.failed):[],[tab,queue,list,scan]);
    const fixing=queue&&queue.slug===original&&tab==='Projects';
    const nextFix=fixing?nextIssue(reviews,original,queue.issue):null;
    function openReview(item,fromHealth){
        if(!choose(item))return;
        setQueue(fromHealth?{slug:item.slug,issue}:null);
        setTool(null);reveal(item.slug);setTab('Projects');setMsg('');
        window.scrollTo(0,0);
    }
    function stageCollection(title,additions,existing){
        const records=collectionRecords(settings,list);
        const record=existing||collectionRecord(crypto.randomUUID(),'editorial',title);
        const updated={...record,slugs:[...record.slugs,...additions.map(p=>p.slug)]};
        const collections=existing?records.map(r=>r.id===record.id?updated:r):[...records,updated];
        setSettings({...settings,collections});
        setCollectionId(record.id);setTool(null);setTab('Collections');
        setMsg(locale==='tr'?'Koleksiyonu kontrol et ve ayarları kaydet.':'Review the collection and save settings.');
    }
    const tabKey = 'krm-admin-tab:' + identity;
    useLayoutEffect(() => {
        let saved;
        try { saved = window.sessionStorage.getItem(tabKey); } catch { /* Storage may be disabled. */ }
        try {resume.current=readWorkspace(sessionStorage.getItem(workspaceKey));}catch{}
        const state=resume.current;
        if(state){
            setSort(state.sort);setSearchQ(state.search);setFilterCategory(state.category);setFilterStatus(state.status);
            setDateFilter(state.date);setShowFilters(state.filters);setCollapsed(state.collapsed);setAdvancedMode(state.advanced);
            sidebarScroll.current=state.sidebar;projectScroll.current=state.scroll;openSections.current=state.sections;
        }
        selectTab(adminSections.some(([id]) => id === saved) ? saved : 'Overview');
    }, [tabKey,workspaceKey]);
    function leavePlan(){
        if(!socialDirty)return true;
        if(!window.confirm(locale==='tr'?'Kaydedilmemiş Instagram planı silinsin mi?':'Discard the unsaved Instagram plan?'))return false;
        setSocialDirty(false);return true;
    }
    function setTab(id) {
        selectTab(id);
        try { window.sessionStorage.setItem(tabKey, id); } catch { /* Navigation still works. */ }
    }
    const previousTab=useRef(tab);
    useLayoutEffect(()=>{if(previousTab.current!==tab){previousTab.current=tab;window.scrollTo({top:0,left:0,behavior:'instant'});}},[tab]);
    const go=id=>{if(busy||saveLock.current||uploadLock.current||(id!==tab&&!leavePlan()))return;setTab(id);setMsg('');setCommandOpen(false);};
    useEffect(()=>{const key=e=>{if(document.querySelector('.krm-dialog[open]'))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setCommandOpen(v=>!v);setCommandQuery('');}if(e.key==='Escape')setCommandOpen(false);};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
    useEffect(()=>{if(commandOpen)commandRef.current?.focus({preventScroll:true});},[commandOpen]);
    function startCommission(row){
        if(busy||!ready)return false;
        if((!original&&(projectDirty||pendingUploads))||recovery.keys.includes('')){
            window.alert(locale==='tr'?'Önce mevcut yeni proje taslağını kaydet veya kapat.':'Save or discard the existing new project draft first.');
            return false;
        }
        if(!canLeaveProject())return false;
        const draft=commissionDraft(row,business.today.slice(0,4));
        const taken=new Set([...list,...trash].map(item=>item.slug));
        const root=draft.slug||'commission';
        draft.slug=root;
        for(let n=2;taken.has(draft.slug);n++)draft.slug=root.slice(0,90)+'-'+n;
        resetProject({...blank,...draft,order:list.length,country:''});
        setOriginal('');setSaved(fingerprint(blank));setSaveState('');setQueue(null);
        uploadedFiles.current.clear();setFailedUploads(null);setUploadState(null);
        setTab('Projects');setMsg(locale==='tr'?'Taslak açıldı. Ülke, marka ve görselleri kontrol et.':'Draft started. Check country, brand and images.');
        return true;
    }
    async function load() {
        try {
            const r = await fetch('/api/projects');
            if (!r.ok)
                throw new Error();
            setOrderRevision(Number(r.headers.get('X-Order-Revision'))); const items=await r.json();setList(items);return items;
        }
        catch {
            setMsg('Could not load projects. Please refresh.');
        }
    }
    useEffect(() => {
        let active=true;
        load().then(items=>{
            if(!active||!items)return;
            const state=resume.current;
            if(state&&!touched.current){
                const item=items.find(row=>row.slug===state.slug);
                if(item){resetProject(item);setOriginal(item.slug);setSaved(fingerprint(item));}
                resumeScroll.current=!state.slug||Boolean(item);
            }
            setReady(true);
        });
        loadTrash(); fetch('/api/settings?gallery=1').then(readResponse).then(s => { setSettings(s); setSavedSettings(JSON.stringify(s)); setSettingsReady(true); }).catch(() => setMsg('Could not load settings. Please refresh before editing.')); return ()=>{active=false;}; }, []);
    const projectDirty = fingerprint(p) !== saved;
    const settingsDirty = settingsReady && JSON.stringify(settings) !== savedSettings;
    const pendingUploads=Boolean(failedUploads?.files?.length);
    const dirty = socialDirty||hasPendingEdits(projectDirty,settingsDirty,pendingUploads);
    const recovery = useDraftRecovery(identity, original, p, projectDirty);
    const [dateFilter,setDateFilter]=useState(''),[bulkYear,setBulkYear]=useState('');
    const visibleProjects = useMemo(()=>archiveProjects(list,searchQ,filterCategory,filterStatus,sort).filter(item=>!dateFilter||(designYear(item.designDate)||'unknown')===dateFilter),[list,searchQ,filterCategory,filterStatus,sort,dateFilter]);
    useEffect(()=>{
        if(sidebarRef.current)sidebarRef.current.scrollTop=sidebarScroll.current;
        if(revealSlug.current && sidebarRef.current){
            const row=Array.from(sidebarRef.current.querySelectorAll('[data-project]')).find(el=>el.dataset.project===revealSlug.current);
            if(row){const container=sidebarRef.current,box=container.getBoundingClientRect(),item=row.getBoundingClientRect();if(item.top<box.top)container.scrollTop+=item.top-box.top;else if(item.bottom>box.bottom)container.scrollTop+=item.bottom-box.bottom;revealSlug.current='';}
        }
    },[list,collapsed,tab,searchQ,filterCategory,filterStatus,sort]);
    const next=nextDraft(visibleProjects,original);
    useLayoutEffect(()=>{
        if(!ready||tab!=='Projects'||!resumeScroll.current)return;
        resumeScroll.current=false;
        document.querySelectorAll('.admin-layout > section details.editor-section').forEach((el,i)=>{el.open=openSections.current.includes(i);});
        if(sidebarRef.current)sidebarRef.current.scrollTop=sidebarScroll.current;
        window.scrollTo(0,projectScroll.current);
    },[ready,tab]);
    useEffect(()=>{
        if(!ready||tab!=='Projects')return;
        function persist(){
            const sections=Array.from(document.querySelectorAll('.admin-layout > section details.editor-section'));
            const state={slug:original,search:searchQ,category:filterCategory,status:filterStatus,sort,date:dateFilter,
                collapsed,filters:showFilters,advanced:advancedMode,sidebar:sidebarScroll.current,scroll:window.scrollY,
                sections:sections.flatMap((el,i)=>el.open?[i]:[])};
            if(!allowExit.current)try{sessionStorage.setItem(workspaceKey,JSON.stringify(state));}catch{}
        }
        persist();
        window.addEventListener('pagehide',persist);
        window.addEventListener('beforeunload',persist);
        return ()=>{window.removeEventListener('pagehide',persist);window.removeEventListener('beforeunload',persist);};
    },[workspaceKey,ready,tab,original,searchQ,filterCategory,filterStatus,sort,dateFilter,collapsed,showFilters,advancedMode]);
    function reveal(slug){revealSlug.current=slug;setSearchQ('');setFilterCategory('All');setFilterStatus('All');setDateFilter('');setCollapsed(false);}
    async function duplicate(){
        if(busy||saveLock.current||uploadLock.current||!original)return;
        if(!canLeaveProject())return;
        saveLock.current=true;setBusy(true);
        try{const result=await readResponse(await fetch('/api/projects/duplicate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:original,revision:p.revision})}));resetProject(result);setOriginal(result.slug);setSaved(fingerprint(result));setSaveState('');uploadedFiles.current.clear();setFailedUploads(null);setUploadState(null);reveal(result.slug);await load();setMsg('Duplicated as an unpublished draft. Images are safely shared.');}
        catch(error){setMsg(error.message);}finally{saveLock.current=false;setBusy(false);}
    }
    useEffect(()=>{
        if(!dirty&&!busy)return;
        const leave=event=>{
            if(allowExit.current)return;
            if(projectDirty)recovery.persist();
            event.preventDefault();event.returnValue='';
        };
        window.addEventListener('beforeunload',leave);
        return()=>window.removeEventListener('beforeunload',leave);
    },[dirty,busy,projectDirty,recovery.persist]);
    async function reorder(from, to) {
        if (busy || from === to)
            return; const ordered = [...list]; ordered.splice(to, 0, ordered.splice(from, 1)[0]); setBusy(true); try {
                const r = await fetch('/api/projects', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slugs: ordered.map(p => p.slug), orderRevision }) });
                const result = await readResponse(r); setOrderRevision(result.orderRevision);
                setList(ordered.map((v, order) => ({ ...v, order })));
                dispatch({type:'sync',value:v=>({...v,order:Math.max(0,ordered.findIndex(i=>i.slug===v.slug))})});
                setMsg('Project order saved.');
            }
        catch {
            setMsg('Could not reorder projects.');
            await load();
        }
        finally {
            setBusy(false);
        }
    }
    function moveImage(from, to) { setP(v => { const images = [...v.images]; images.splice(to, 0, images.splice(from, 1)[0]); return { ...v, images }; }); }
    async function remove() {
        if(!original||busy||saveLock.current||uploadLock.current)return;
        saveLock.current=true;setBusy(true);try{
                const r = await fetch('/api/projects', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: original, revision: p.revision }) });
                await readResponse(r);
                recovery.discard({suppress:true});uploadedFiles.current.clear();setFailedUploads(null);setUploadState(null);setSaveState('');
                resetProject({ ...blank, images: [] }); setSaved(fingerprint({ ...blank, images: [] })); await loadTrash();
                setOriginal('');
                await load();
                setMsg('Project deleted.');
            }
        catch (error) {
            setMsg(error.message);
        }
        finally {
            saveLock.current=false;setBusy(false);
        }
    }
    async function patchProject(item,fields,reverting=false) {
        if(busy||saveLock.current||uploadLock.current)return;
        if(item.slug===original&&(projectDirty||pendingUploads))throw new Error(t('Save or discard the current project edits before bulk actions.'));
        saveLock.current=true;setBusy(true);
        try{
            const result=await readResponse(await fetch('/api/projects/'+item.slug,{method:'PATCH',
                headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,revision:item.revision})}));
            setList(items=>items.map(row=>row.slug===item.slug?result:row));
            if(item.slug===original){resetProject(result);setSaved(fingerprint(result));setSaveState('Saved');}
            setQuickUndo(reverting?null:{item:result,fields:Object.fromEntries(Object.keys(fields).map(k=>[k,item[k]??null]))});
            setTool(null);
            setMsg(locale==='tr'?'Proje güncellendi.':'Project updated.');
        } finally {saveLock.current=false;setBusy(false);}
    }
    async function save(advance=false) {
        if(busy||saveLock.current||uploadLock.current)return;
        const brandIdentity=p.brandIdentity?normalizeBrandIdentity(p.brandIdentity):p.brandIdentity;
        const brandIssue=brandIdentity?brandIdentityError(brandIdentity):'';
        if(brandIssue){setMsg(t(brandIssue));return;}
        const kitIssue=kitCollectionError(p.kitCollection);
        if(kitIssue){setMsg(t(kitIssue));return;}
        if(p.designDate && !validDesignDate(p.designDate)){setMsg('Enter a real date using YYYY, YYYY-MM or YYYY-MM-DD.');return;}
        if(p.instagramUrl&&!instagramPostUrl(p.instagramUrl)){setMsg(t('Use an HTTPS Instagram post, reel or share URL.'));return;}
        if((p.contentBlocks||[]).some(block=>!block.images.length)){setMsg(t('Choose at least one image.'));return;}
        if(!paletteInputValid(p.palette)){setMsg(t('Use #RRGGBB.'));return;}
        saveLock.current=true;setSaving(true);setSaveState('');setBusy(true); try {
            const r = await fetch('/api/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...p,brandIdentity,imageDimensions:p.imageDimensions?Object.fromEntries(Object.entries(p.imageDimensions).filter(([src])=>projectImageSources(p).includes(src))):p.imageDimensions, originalSlug: original }) });
            const result = await readResponse(r); recovery.discard({suppress:true}); resetProject(result); setSaved(fingerprint(result));
            setSaveState('Saved'); if(!original&&advance!==true)reveal(result.slug);
            setOriginal(result.slug);
            setMsg(result.published ? 'Project published.' : result.scheduledAt ? 'Publication scheduled.' : 'Draft saved.');
            const refreshed=await load();
            if(advance==='fix'&&refreshed&&queue){
                const target=nextIssue(reviewArchive(refreshed,scan?.failed),result.slug,queue.issue);
                if(target){
                    resetProject(target);setOriginal(target.slug);setSaved(fingerprint(target));setSaveState('');
                    uploadedFiles.current.clear();setFailedUploads(null);setUploadState(null);reveal(target.slug);
                    setQueue({...queue,slug:target.slug});window.scrollTo(0,0);
                }else{setQueue(null);setTab('Health');}
            }
            if(advance===true&&next&&refreshed){
                const target=refreshed.find(row=>row.slug===next.slug&&!row.published&&!row.scheduledAt);
                if(target){
                    resetProject(target);setOriginal(target.slug);setSaved(fingerprint(target));setSaveState('');
                    uploadedFiles.current.clear();setFailedUploads(null);setUploadState(null);revealSlug.current=target.slug;
                    window.scrollTo(0,0);
                }
            }
        }
        catch (error) {
            setSaveState('Save failed — '+error.message);
            setMsg(t('Save failed or unconfirmed.') + ' ' + t(error.message) + ' ' + t('Your edits remain in this form. Check the project before retrying an interrupted request.'));
        }
        finally {
            saveLock.current=false;setSaving(false);
            setBusy(false);
        }
    }

    // Keyboard Shortcuts
    async function uploadCollectionAsset(file,apply){
        if(busy||saveLock.current||uploadLock.current)return;
        uploadLock.current=true;setBusy(true);setMsg('Uploading collection image…');
        try{const result=await uploadArtwork(await optimizeArtwork(file));apply(result.url);setMsg('Collection image uploaded. Save settings to publish changes.');}
        catch(error){setMsg(error.message);}finally{uploadLock.current=false;setBusy(false);}
    }
    async function saveSettings(){
        if(!settingsReady||busy||saveLock.current||uploadLock.current||!settingsDirty)return;
        saveLock.current=true;setBusy(true);
        try{
            const data=await readResponse(await fetch('/api/settings?gallery=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)}));
            setSettings(data);setSavedSettings(JSON.stringify(data));if(settings.removeKitCollections?.length){await load();await loadTrash();}setMsg('Settings saved.');
        }catch(error){setMsg(error.message);}finally{saveLock.current=false;setBusy(false);}
    }
    async function signOut(){
        if(busy||saveLock.current||uploadLock.current)return;
        if((dirty||recovery.keys.length)&&!window.confirm(t('Signing out clears local project drafts and unsaved changes. Continue?')))return;
        saveLock.current=true;setBusy(true);
        try{
            await readResponse(await fetch('/api/auth/logout',{method:'POST'}));
            recovery.clear();allowExit.current=true;
            try{sessionStorage.removeItem('krm-social:'+identity);sessionStorage.removeItem(workspaceKey);sessionStorage.removeItem(tabKey);}catch{}
            location.assign('/admin/login');
        }catch(error){allowExit.current=false;saveLock.current=false;setBusy(false);setMsg(error.message);}
    }
    // Escape is reserved for dialogs and the command palette; it never clears the editor.
    useEffect(()=>{
        const handleKeys=e=>{
            if(e.defaultPrevented||e.isComposing||!(e.metaKey||e.ctrlKey)||e.key.toLowerCase()!=='s')return;
            if(!['Projects','Settings','Collections','Seasonal Editions'].includes(tab))return;
            e.preventDefault();
            if(e.repeat||busy||commandOpen||tool||document.querySelector('[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]'))return;
            if(tab==='Projects'&&projectDirty)save();
            if(tab!=='Projects')saveSettings();
        };
        window.addEventListener('keydown',handleKeys);
        return()=>window.removeEventListener('keydown',handleKeys);
    },[save,saveSettings,busy,tab,commandOpen,projectDirty,tool]);

    async function assignYear() {
        if (busy || saveLock.current || uploadLock.current || projectDirty || pendingUploads) { setMsg('Save or set aside the current edits before assigning dates.'); return; }
        const items = list.filter(item=>selected.has(item.slug));
        if (!/^[1-9]\d{3}$/.test(bulkYear) || !items.length || items.length>100) { setMsg('Enter a four-digit year and select 1–100 projects.'); return; }
        const precise = items.filter(item=>item.designDate?.length>4).length;
        if (!window.confirm(
          `Assign ${bulkYear} to ${items.length} selected projects?${precise ? ` This replaces ${precise} month or exact dates.` : ''}`
        )) return;
        saveLock.current=true;setBusy(true);
        try {
            const result = await readResponse(await fetch('/api/projects/design-year',{method:'POST',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({year:bulkYear,overwritePrecise:precise>0,projects:items.map(({slug,revision})=>({slug,revision}))})}));
            setSelected(new Set());
            const updated = await load();
            const current = updated?.find(item=>item.slug===original);
            if (current && items.some(item=>item.slug===original)) { resetProject(current);setSaved(fingerprint(current)); }
            setMsg(result.updated+' design dates updated.');
        } catch (error) { setMsg(error.message); }
        finally { saveLock.current=false;setBusy(false); }
    }
    async function bulkAction(type) { if(busy||saveLock.current||uploadLock.current)return;if(projectDirty||pendingUploads){setMsg('Save or discard the current project edits before bulk actions.');return;}
        if (!window.confirm(t({publish:'Confirm publishing {count} projects?',draft:'Confirm moving {count} projects to drafts?',delete:'Confirm deleting {count} projects?'}[type],{count:selected.size}))) return;
        setBusy(true);
        try {
            const slugs = Array.from(selected);
            await Promise.all(slugs.map(async slug => {
                const item = list.find(l => l.slug === slug);
                if (!item) return;
                if (type === 'delete') {
                    return readResponse(await fetch('/api/projects', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, revision: item.revision }) }));
                } else if (type === 'publish' || type === 'draft') {
                    // Since catalog is monolithic again, item is the full object
                    return readResponse(await fetch('/api/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...item, published: type === 'publish', scheduledAt:null, originalSlug: slug }) }));
                }
            }));
            const opMap = {publish:'Published {count} projects.',draft:'Moved {count} projects to drafts.',delete:'Deleted {count} projects.'};
            setMsg(t(opMap[type],{count:selected.size}));
            setSelected(new Set());
            const refreshed=await load();
            if(refreshed&&selected.has(original)){
                const current=refreshed.find(item=>item.slug===original)||{...blank,images:[]};
                resetProject(current);setOriginal(current.slug);setSaved(fingerprint(current));
            }
            if (type === 'delete') await loadTrash();
        } catch (e) {
            setMsg(e.message);
        } finally {
            setBusy(false);
        }
    }
    const publishedProject = list.find(item => item.slug === original && item.published);
    async function upload(files, blockIndex=null) {
        if(!files?.length||busy||uploadLock.current)return;
        const queue=sortedFiles(files), seen=new Set();let completed=0,index=0;
        uploadLock.current=true;setBusy(true);setFailedUploads(null);
        setUploadState({total:queue.length,completed:0,percent:0,name:''});
        try {
            const renderSide=blockIndex==='front'||blockIndex==='back'?blockIndex:null;
            const current=renderSide?[]:blockIndex===null?p.images:p.contentBlocks?.[blockIndex]?.images;
            if(!current||current.length+queue.length>(renderSide?1:blockIndex===null?30:12))throw new Error('Too many images for this gallery or content block.');
            for(;index<queue.length;index++){
                const file=queue[index];
                if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw new Error('Choose JPG, PNG or WebP images under 12 MB.');
                // Content digest catches repeated files even if renamed. Cache only confirmed uploads.
                const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
                const target=blockIndex===null?'gallery':'block:'+blockIndex;
                const identity=target+':'+digest;
                if(seen.has(identity)){completed++;setUploadState({total:queue.length,completed,percent:100,name:file.name+' — duplicate skipped'});continue;} seen.add(identity);
                setUploadState({total:queue.length,completed,percent:0,name:file.name+' — optimizing'});
                let result=uploadedFiles.current.get(digest);
                if(!result){
                    const optimized=await optimizeArtwork(file);
                    result=await uploadArtwork(optimized,percent=>setUploadState({total:queue.length,completed,percent,name:file.name}));
                    uploadedFiles.current.set(digest,result);
                }
                setP(value=>({...value,imageDimensions:{...value.imageDimensions,...(result.width&&result.height?{[result.url]:{width:result.width,height:result.height}}:{})},...(renderSide?{renderViews:setRenderSide(value.renderViews,renderSide,result.url)}:blockIndex===null?{images:value.images.includes(result.url)?value.images:[...value.images,result.url]}:{contentBlocks:value.contentBlocks.map((block,i)=>i===blockIndex?{...block,images:block.images.some(img=>img.src===result.url)?block.images:[...block.images,{src:result.url,alt:value.title}]}:block)})}));
                completed++;setUploadState({total:queue.length,completed,percent:100,name:file.name});
            }
            setMsg('Images ready. Save the project to keep this order.');
        }catch(error){setFailedUploads({files:queue.slice(index),blockIndex});setMsg(error.message+' Confirmed uploads remain in this draft. Retry only failed / remaining files. An interrupted transfer may leave an unattached upload.');}
        finally{uploadLock.current=false;setBusy(false);}
    }
    return <main dir="ltr" lang={locale} className={"admin studio-shell"+(compactNav?" studio-nav-compact":"")+(advancedMode?" studio-advanced-mode":"")}><header><a href="/"><Image src="/krmIconDarkMode.png" alt="KRM Design" width={110} height={40} className="logo-dark"  /><Image src="/krmIconLightMode.png" alt="KRM Design" width={110} height={40} className="logo-light"  /></a><span><T>{"Studio management"}</T></span><div className="studio-header-actions"><AdminControls/><button type="button" className="studio-sign-out" disabled={busy} onClick={signOut}><T>Sign out</T></button></div></header><nav className="admin-tabs studio-nav" aria-label="Studio sections"><button className="studio-nav-toggle" type="button" onClick={()=>setCompactNav(v=>!v)} aria-label={compactNav?'Expand navigation':'Collapse navigation'}>{compactNav?<PanelLeftOpen size={18}/>:<><PanelLeftClose size={18}/><span>{t("Workspace")}</span></>}</button>{sections.map(([id,name,Icon])=><button type="button" disabled={busy} aria-pressed={id===tab} key={id} title={name} aria-label={name} onClick={()=>go(id)}><Icon size={18}/><span>{name}{id==='Inquiries'&&unread>0?' · '+unread:''}</span></button>)}<button type="button" onClick={()=>{setCommandQuery('');setCommandOpen(true);}} title="Quick search (Ctrl+K)"><span>{t("Quick search · Ctrl+K")}</span></button><label className="studio-mode"><input type="checkbox" checked={advancedMode} onChange={e=>setAdvancedMode(e.target.checked)}/><span>{t("Advanced tools")}</span></label></nav><div className="studio-main">{commandOpen&&<div className="studio-command-backdrop" onClick={()=>setCommandOpen(false)}><section className="studio-command" role="dialog" aria-label={t("Quick search")} onClick={e=>e.stopPropagation()}><div className="studio-command-head"><input ref={commandRef} value={commandQuery} onChange={e=>setCommandQuery(e.target.value)} placeholder={t("Search sections or projects…")} aria-label={t("Search sections or projects")}/><button onClick={()=>setCommandOpen(false)} aria-label={t("Close quick search")}>×</button></div>{sections.filter(([,name])=>name.toLowerCase().includes(commandQuery.toLowerCase())).map(([id,name])=><button key={id} onClick={()=>go(id)}>{name} ↗</button>)}{commandQuery.trim()&&list.filter(p=>p.title?.toLowerCase().includes(commandQuery.toLowerCase())).slice(0,12).map(item=><button key={item.slug} onClick={()=>{if(leavePlan()&&choose(item)){setTab('Projects');setCommandOpen(false);setMsg('');}}}>{item.title} ↗</button>)}</section></div>}{msg&&<div className="studio-toast" role="status"><span>{t(msg)}</span><button type="button" onClick={()=>setMsg('')} aria-label={locale==='tr'?'Bildirimi kapat':'Dismiss notification'}>×</button></div>}{dirty&&<p role="status" className="unsaved-indicator">{[projectDirty&&t("Unsaved project edits"),settingsDirty&&t("Unsaved settings"),pendingUploads&&t("Pending upload retries"),socialDirty&&(locale==='tr'?'Kaydedilmemiş Instagram planı':'Unsaved Instagram plan')].filter(Boolean).join(" · ")}</p>}{tab==='Overview'&&<section className="studio-overview"><p className="eyebrow">{t("YOUR CREATIVE WORKSPACE")}</p><h1>KRM Studio.</h1><p>{t("Manage your designs, website and audience.")}</p><div className="studio-metrics">{[['Projects',list.length],['Published',list.filter(p=>p.published&&!p.deleted).length],['Drafts',list.filter(p=>!p.published&&!p.deleted).length],['Inquiries',business.rows.filter(row=>row.folder==='inbox').length]].map(([name,value])=><div key={name}><small>{t(name)}</small><strong>{value}</strong></div>)}</div><div className="studio-quick"><button disabled={busy} onClick={()=>go('Inquiries')}>Business Studio · {unread} {locale==='tr'?'okunmadı':'unread'} · {due} {locale==='tr'?'bugün veya geciken':'due or overdue'} ↗</button></div><PublicationCalendar projects={list} onChoose={item=>{if(choose(item)){reveal(item.slug);setTab('Projects');}}} disabled={busy}/>{settingsReady&&<SeasonalUpcoming config={settings.seasonal} onChoose={id=>{setInitialEdition(id);go('Seasonal Editions')}}/>}<div className="studio-quick"><button className="solid-button" disabled={busy} onClick={()=>{if(choose({...blank,images:[],order:list.length,homepage:true}))setTab('Projects');}}>{t("+ New project")}</button><a href="/" target="_blank" rel="noopener noreferrer">{t("View website ↗")}</a></div><h2>{t("Workspace")}</h2><div className="studio-navigation">{sections.slice(1).map(([id,name,Icon],i)=><button key={id} disabled={busy} onClick={()=>go(id)}><Icon size={22}/><strong>{name} ↗</strong><span>{t(['Create, edit and publish your designs.','Manage portfolio collections.','Manage special days and website themes.','See how people explore your work.','Read and respond to inquiries.','Homepage, contact and working terms.','Review website languages.','Media storage and maintenance.',locale==='tr'?'Eksikleri bul ve sırayla düzenle.':'Find missing content and review images.',locale==='tr'?'Paylaşım, takvim ve teklif bağlantıları.':'Plan posts and campaign links.'][i])}</span></button>)}</div><h2>{t("Recently edited")}</h2><div className="studio-recent">{list.filter(p=>p.updated).slice().sort((a,b)=>String(b.updated).localeCompare(String(a.updated))).slice(0,5).map(item=><button key={item.slug} disabled={busy} onClick={()=>{if(choose(item))setTab('Projects');}}>{item.images?.[0]&&<img src={mediaThumbnailUrl(item.images[0])} alt="" width="40" height="48"/>}<span>{item.title}</span><small>{t(item.published?'Published':'Draft')}</small></button>)}</div></section>}{tab==='Health'&&<HealthCenter rows={reviews} issue={issue} filter={setIssue} ready={ready} open={item=>openReview(item,true)} scan={scan} setScan={setScan}/>}
    {tab === 'Translations' && <TranslationCoverage projects={list} onChoose={item=>{if(choose(item))setTab('Projects');}}/>}{tab === 'Analytics' && <AdminAnalytics business={business}/>}
    {tab==='Social'&&<SocialStudio identity={identity} list={list} business={business} ready={ready} busy={busy} setBusy={setBusy} changed={setSocialDirty}/>}{tab === 'Statistics' && <ArchiveStatistics state={statistics} onChoose={slug=>{const item=list.find(p=>p.slug===slug);if(!item){setMsg('Project list changed. Reload the admin before opening this project.');return;}if(choose(item))setTab('Projects');}}/>}{tab === 'Projects' && <><div className="editor-action-bar" role="region" aria-label="Project actions"><button aria-expanded={!collapsed} aria-controls="project-sidebar" onClick={()=>setCollapsed(v=>!v)}>{t(collapsed?'Show archive':'Hide archive')}</button><div className="editor-action-title"><strong>{p.title||t('New project')}</strong><small role="status">{t(saving?'Saving…':projectDirty?'Unsaved changes':pendingUploads?'Pending upload retries':saveState||'No unsaved changes')} · {p.updated?<><span>{t('Last modified ')}</span><time dateTime={p.updated}>{new Date(p.updated).toLocaleString()}</time></>:t('Not saved yet')}</small></div><button className="solid-button" disabled={busy} onClick={()=>save()}>{t(saving?'Saving…':'Save project')}</button>{(projectDirty||pendingUploads)&&<button type="button" disabled={busy} onClick={discardEditor}><T>Discard editor changes</T></button>}{publishedProject&&<><a href={'/projects/'+original} target="_blank" rel="noopener noreferrer">{t("View Live Project ↗")}</a><button onClick={async()=>{try{await navigator.clipboard.writeText(new URL('/projects/'+original,location.origin).href);setMsg('Project URL copied.');}catch{setMsg('Could not copy URL. Use View Live Project to copy it manually.');}}}>{t("Copy Project URL")}</button></>}</div>{(recovery.candidate || recovery.status)&&<aside className="draft-recovery" aria-label="Draft recovery">
      {recovery.candidate?<><p>A local editing draft is available for this project. {recovery.candidate.revision!==(p.revision??null)&&'The server revision is newer or different. Review recovered text manually; Save will not overwrite the newer version.'}</p><button disabled={busy} onClick={()=>{if(projectDirty&&!window.confirm('Replace the changes currently in the editor?'))return;setP(restoreRecovery(p,recovery.candidate));recovery.dismiss();}}>Restore local changes</button> <button disabled={busy} onClick={recovery.discard}>Discard local draft</button></>:<small role="status">{recovery.status}</small>}
    </aside>}<div className={'admin-layout'+(collapsed?' sidebar-collapsed':'')}><aside id="project-sidebar" hidden={collapsed} ref={sidebarRef} onScroll={e=>sidebarScroll.current=e.currentTarget.scrollTop}><button className="solid-button" disabled={busy} onClick={() => choose({ ...blank, images: [], order: list.length, homepage: true })}><T>{"+ New project"}</T></button><p className="admin-hint studio-technical">{t('Reorder with arrows or drag in Portfolio order, without filters.')}</p>

        <div className="filter-bar" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '0 0 12px' }}>
            <input className="admin-search-input" style={{ margin: 0 }} aria-label={t("Search by project, team, country or brand")} placeholder={t("Search projects…")} value={searchQ} onChange={e => setSearchQ(e.target.value)} />
            <button type="button" className="studio-filter-toggle" aria-expanded={showFilters} onClick={()=>setShowFilters(v=>!v)}><SlidersHorizontal size={16}/> Filters {(filterCategory!=='All'||filterStatus!=='All'||dateFilter)?'· Active':''}</button>
            <div hidden={!showFilters} style={{ gap: '8px' }}>
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent style={{ zIndex: 9999 }}>
                        <SelectItem value="All"><T>{"All Types"}</T></SelectItem>
                        <SelectItem value="Club"><T>{"Club"}</T></SelectItem>
                        <SelectItem value="National"><T>{"National"}</T></SelectItem>
                    </SelectContent>
                </Select>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent style={{ zIndex: 9999 }}>
                        <SelectItem value="All"><T>{"All Statuses"}</T></SelectItem>
                        <SelectItem value="Published"><T>{"Published"}</T></SelectItem>
                        <SelectItem value="Draft"><T>{"Draft"}</T></SelectItem>
                        <SelectItem value="Scheduled"><T>{"Scheduled"}</T></SelectItem>
                    </SelectContent>
                </Select>
            </div>
        </div>

        {selected.size>0&&<div className="design-year-assignment"><label>{t("Design year")}<input inputMode="numeric" maxLength={4} placeholder="YYYY" value={bulkYear} onChange={e=>setBulkYear(e.target.value)}/></label><button disabled={busy} onClick={assignYear}>Assign year · {selected.size}</button></div>}<label hidden={!showFilters} className="archive-sort">{t("Design year")}<select value={dateFilter} onChange={event=>setDateFilter(event.target.value)}><option value="">{t("All design dates")}</option><option value="unknown">{t("Undated")}</option>{[...new Set(list.map(item=>designYear(item.designDate)).filter(Boolean))].sort().reverse().map(year=><option key={year}>{year}</option>)}</select></label>
        <label className="archive-sort">{t("Sort")}<select value={sort} onChange={e=>setSort(e.target.value)}>{['Portfolio order','Newest','Oldest','A–Z','Z–A'].map(v=><option key={v} value={v}>{t(v)}</option>)}</select></label><p className="admin-hint" role="status">{visibleProjects.length} results / {list.length} projects</p>{(sort==='Newest'||sort==='Oldest')&&<p className="admin-hint studio-technical">Projects without a recorded creation date appear last.</p>}{visibleProjects.map(item => { const index=list.indexOf(item);
            let hidden = false;

            if (filterCategory !== 'All' && item.kind !== filterCategory) hidden = true;
            if (filterStatus === 'Published' && !item.published) hidden = true;
            if (filterStatus === 'Draft' && (item.published||item.scheduledAt)) hidden = true;
            if (filterStatus === 'Scheduled' && (item.published||!item.scheduledAt)) hidden = true;
            if (hidden) return null;

            const canDrag = sort === 'Portfolio order' && !searchQ && filterCategory === 'All' && filterStatus === 'All' && !dateFilter && !busy;

            return <div className="admin-project-row" data-project={item.slug} key={item.slug} draggable={canDrag} onDragStart={() => projectDrag.current = index} onDragEnd={()=>projectDrag.current=null} onDragOver={e => e.preventDefault()} onDrop={e => {
                e.preventDefault(); if (projectDrag.current !== null && canDrag)
                    reorder(projectDrag.current, index); projectDrag.current = null;
            }}>
                <div style={{ display: 'flex', alignItems: 'center', marginRight: '6px' }}>
                    <input type="checkbox" aria-label={"Select "+item.title} className="modern-toggle" style={{ width: '16px', height: '16px' }} checked={selected.has(item.slug)} onChange={e => {
                        const s = new Set(selected);
                        if (e.target.checked) s.add(item.slug); else s.delete(item.slug);
                        setSelected(s);
                    }} />
                </div>
                <button disabled={busy} className="admin-project" aria-current={original === item.slug ? 'true' : undefined} onClick={() => choose(item)}>
                    {item.images[0]&&<Image className="archive-thumbnail" src={mediaThumbnailUrl(item.images[0])} alt="" width={40} height={48} sizes="40px" unoptimized={item.images[0].startsWith('/api/media/')} loading="lazy"/>}<span>{item.title}</span>
                    <small><T>{item.published ? 'Published' : item.scheduledAt ? 'Scheduled' : 'Draft'}</T> {item.homepage !== false ? '· ⌂' : ''} {item.featured ? '· ★' : ''}{item.acquisition&&' · '+rightsCopy(locale)[item.acquisition.state]}</small>
                {recovery.keys.includes(item.slug)&&<small>{t('Local draft')}</small>}</button>
                <button type="button" className="krm-quick" disabled={busy||(item.slug===original&&(projectDirty||pendingUploads))}
                    title={locale==='tr'?'Hızlı düzenle':'Quick edit'} aria-label={(locale==='tr'?'Hızlı düzenle':'Quick edit')+' · '+item.title} onClick={()=>setTool({type:'quick',item})}>
                    <Pencil aria-hidden="true"/>
                </button>
                <div className="order-buttons studio-order-buttons" style={{ opacity: canDrag ? 1 : 0.3, pointerEvents: canDrag ? 'auto' : 'none' }}>
                    <button disabled={!canDrag || index === 0} aria-label={t('Move to top')} onClick={() => reorder(index, 0)}>⇈</button>
                    <button disabled={!canDrag || index === 0} aria-label={t('Move project earlier')} onClick={() => reorder(index, index - 1)}>↑</button>
                    <button disabled={!canDrag || index === list.length - 1} aria-label={t('Move project later')} onClick={() => reorder(index, index + 1)}>↓</button>
                </div>
            </div>
        })}
        {selected.size > 0 && (
            <div style={{ position: 'sticky', bottom: '16px', background: 'var(--admin-surface-2)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--admin-border)', display: 'flex', gap: '8px', zIndex: 99, alignItems: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}>
                <span style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--admin-text)', whiteSpace: 'nowrap' }}>{selected.size} <T>{"selected"}</T></span>
                <div style={{ flex: 1 }} />
                <button className="solid-button" disabled={busy} style={{ minWidth: 0, width: 'auto', padding: '6px 12px', fontSize: '12px' }} onClick={() => bulkAction('publish')}><T>{"Publish"}</T></button>
                <button className="solid-button" disabled={busy} style={{ minWidth: 0, width: 'auto', padding: '6px 12px', fontSize: '12px' }} onClick={() => bulkAction('draft')}><T>{"Draft"}</T></button>
                <button disabled={busy} style={{ padding: '6px 12px', fontSize: '12px', color: 'var(--admin-danger)' }} onClick={() => bulkAction('delete')}><T>{"Trash"}</T></button>
            </div>
        )}

        <details className="trash-panel"><summary><T>Trash</T> ({trash.length})</summary>{trash.map(item => <div className="admin-project-row" key={item.slug}><span>{item.title}</span><button disabled={busy} onClick={async () => { setBusy(true); try { await readResponse(await fetch('/api/projects/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug: item.slug, revision: item.revision }) })); await load(); await loadTrash(); setMsg('Restored as draft.'); } catch (error) { setMsg(error.message); } finally { setBusy(false); } }}><T>Restore</T></button></div>)}</details></aside><section><h1>{p.title || t('New project')}</h1>{fixing&&<div className="ci-queue">
                <button disabled={busy} onClick={()=>go('Health')}>← {locale==='tr'?'İçerik sağlığı':'Content health'}</button>
                <span>{queue.issue==='all'?(locale==='tr'?'Kontrol edilecek':'Needs review'):issues[queue.issue][locale==='tr'?1:0]}</span>
                {nextFix&&<button disabled={busy} onClick={()=>openReview(nextFix,true)}>{locale==='tr'?'Atla':'Skip'}</button>}
                <button disabled={busy||pendingUploads} onClick={()=>save('fix')}>{nextFix?(locale==='tr'?'Kaydet ve sonrakini düzelt':'Save & fix next'):(locale==='tr'?'Kaydet ve listeye dön':'Save & return')}</button>
            </div>}
            <StudioBar stored={!!original&&!pendingUploads} canSuggest={settingsReady} busy={busy||!ready} open={setTool} history={history} undo={()=>dispatch({type:'undo'})} redo={()=>dispatch({type:'redo'})} next={!pendingUploads&&original?next:null} saveNext={()=>save(true)}/>
            {quickUndo&&<div className="krm-tools"><span>{quickUndo.item.title}</span>
                <button disabled={busy} onClick={()=>patchProject(quickUndo.item,quickUndo.fields,true).catch(e=>setMsg(e.message))}>{locale==='tr'?'Hızlı düzenlemeyi geri al':'Undo quick edit'}</button>
                <button onClick={()=>setQuickUndo(null)}>{locale==='tr'?'Kapat':'Dismiss'}</button>
            </div>}
            {tool&&<StudioDialog settings={settings} stageCollection={stageCollection} openProject={item=>openReview(item,false)} tool={tool} identity={identity} project={p} original={original} list={list} trash={trash} busy={busy} setBusy={setBusy} load={load}
                close={()=>setTool(null)} patchProject={patchProject}
                postDraft={async data=>readResponse(await fetch('/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}))}
                apply={value=>{setP(value);setTool(null);setMsg(locale==='tr'?'Editöre uygulandı. Kaydetmeden önce kontrol et.':'Applied to editor. Review before saving.');}}/>}
            <ProjectReadiness project={p}/><datalist id="country-suggestions">{sortLabels([...new Set(list.map(i => i.country).filter(Boolean))],locale,t).map(c => <option key={c} value={c} />)}</datalist><datalist id="brand-suggestions">{sortLabels(brandOptions(list),locale).map(b => <option key={b} value={b} />)}</datalist><fieldset className="inquiry-form" disabled={busy}><legend className="wide">{t("General information")}</legend>{['title', 'slug'].map(key => <label key={key}><T>{key}</T><input disabled={busy || (key === 'slug' && !!original)} value={p[key]} onChange={e => {const value=e.target.value;setP(current=>({...current,[key]:value}));}} /></label>)}
            <TeamSuggestionField key={original||'new-project'} value={p.team} suggestions={teamSuggestions} disabled={busy}
              onChange={team=>setP(current=>({...current,team}))}
              onSelect={suggestion=>setP(current=>selectTeamSuggestion(current,suggestion,{isNew:!original}))}/>
            <label><T>country</T><input value={p.country} onChange={e=>{const country=e.target.value;setP(current=>({...current,country}));}} list="country-suggestions" /></label>
            <BrandEditor project={p} onChange={identity=>setP(current=>({...current,brandIdentity:identity,brand:brandDisplay(normalizeBrandIdentity(identity))}))} />
            <label><T>year</T><input value={p.year} onChange={e=>setP({...p,year:e.target.value})}/></label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--admin-muted)' }}><T>{"Type"}</T></span>
                <Select disabled={busy} value={p.kind} onValueChange={v => setP({ ...p, kind: v })}>
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent style={{ zIndex: 9999 }}>
                        <SelectItem value="Club"><T>{"Club"}</T></SelectItem>
                        <SelectItem value="National"><T>{"National"}</T></SelectItem>
                    </SelectContent>
                </Select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--admin-muted)' }}><T>{"Status"}</T></span>
                <Select disabled={busy} value={p.status} onValueChange={v => setP({ ...p, status: v, acquisition:v==='Concept'?p.acquisition:null })}>
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent style={{ zIndex: 9999 }}>
                        <SelectItem value="Concept"><T>{"Concept"}</T></SelectItem>
                        <SelectItem value="Commissioned"><T>{"Commissioned"}</T></SelectItem>
                        <SelectItem value="Produced"><T>{"Produced"}</T></SelectItem>
                    </SelectContent>
                </Select>
            </div>

            <RightsEditor project={p} locale={locale} current={canAcquire(publishedProject)} disabled={busy} onChange={acquisition=>setP({...p,acquisition})}/>
            <label className="wide">{t("Original design date")}<input value={p.designDate??''} placeholder="YYYY, YYYY-MM or YYYY-MM-DD" maxLength={10} onChange={e=>setP({...p,designDate:e.target.value||null})}/><small>{t('Blank means unknown. This is not the season or archive creation date.')}</small></label>
            <KitCollectionEditor key={`kit:${original||'new'}`} project={p} projects={list} trash={trash} disabled={busy} onChange={kitCollection=>setP(current=>({...current,kitCollection}))}/>
            <label className="wide"><T>{"Description"}</T><textarea rows={5} value={p.description} onChange={e => setP({ ...p, description: e.target.value })} /></label>
            <div className="wide editorial-options studio-technical">{[['lead','Emphasize opening paragraph'],['closing','Emphasize closing paragraph']].map(([key,label])=><label key={key}><input type="checkbox" checked={Boolean(p.descriptionEmphasis?.[key])} onChange={event=>setP({...p,descriptionEmphasis:{lead:false,closing:false,...p.descriptionEmphasis,[key]:event.target.checked}})}/> {t(label)}</label>)}
            {(p.descriptionEmphasis?.lead||p.descriptionEmphasis?.closing)&&<details><summary>{t('Preview typography')}</summary><ProjectDescription text={p.description} {...p.descriptionEmphasis}/></details>}</div>
            <details className="editor-section wide"><summary>{t('Colors & palette')}</summary><PaletteEditor project={p} disabled={busy} onChange={palette=>setP(value=>({...value,palette}))}/></details>
            <details className="editor-section wide"><summary>{t('Inspiration & story')}</summary><ProjectContentEditor onUpload={(index,files)=>upload(files,index)} project={p} disabled={busy} onChange={change=>setP(value=>({...value,...change}))}/></details>

            <RenderViewEditor key={`render:${original||'new'}`} project={p} disabled={busy} onUpload={(side,files)=>upload(files,side)} onRemove={side=>setP(current=>({...current,renderViews:setRenderSide(current.renderViews,side,null)}))}/>

            <div className="visibility-card wide">
                <h3>{t('Publishing')}</h3>
                {!p.published&&<div className="studio-schedule-field"><label>{t('Schedule publication (Türkiye time)')}<input type="datetime-local" disabled={busy} value={validPublicationTime(p.scheduledAt)?new Date(Date.parse(p.scheduledAt)+10800000).toISOString().slice(0,16):''} onChange={e=>{const value=e.target.value;setP(current=>({...current,scheduledAt:value?istanbulPublicationTime(value):null,published:false}));}}/></label><small>{t('Save the project to schedule. Publication activates on the first catalog or hero request after this time.')}</small>{p.scheduledAt&&<button type="button" disabled={busy} onClick={()=>setP(current=>({...current,scheduledAt:null}))}>{t('Cancel schedule')}</button>}</div>}
                <div className="visibility-group">
                    <label className="toggle-label">
                        <div className="toggle-text">
                            <strong><T>{"Published"}</T></strong>
                            <span><T>{"Make project visible on the site"}</T></span>
                        </div>
                        <input type="checkbox" className="modern-toggle" checked={p.published} onChange={e => setP({ ...p, published: e.target.checked, scheduledAt:null })} />
                    </label>
                    <label className="toggle-label">
                        <div className="toggle-text">
                            <strong><T>{"Show on homepage"}</T></strong>
                            <span><T>{"Display this project in the main portfolio stream"}</T></span>
                        </div>
                        <input type="checkbox" className="modern-toggle" checked={p.homepage !== false} onChange={e => setP({ ...p, homepage: e.target.checked })} />
                    </label>
                    <label className="toggle-label hero-candidate-label studio-technical">
                        <div className="toggle-text">
                            <strong><T>{"Legacy featured flag"}</T></strong>
                            <span><T>{"Preserved metadata. Homepage Hero is selected independently in Settings."}</T></span>
                        </div>
                        <input type="checkbox" className="modern-toggle" checked={p.featured} onChange={e => setP({ ...p, featured: e.target.checked })} />
                    </label>
                </div>
            </div>

            <label className="wide upload-zone"><T>{"Add project images"}</T><input type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e => {upload(e.target.files);e.target.value='';}} /><small>{t("The first image is your cover.")} {locale==='tr'?'Dosya adına göre sıralanır (1, 2, 10).':'Files sort by name (1, 2, 10).'}</small></label></fieldset>{uploadState&&<div className="upload-progress" role="status"><p>{uploadState.completed} completed · {uploadState.total-uploadState.completed} remaining / failed</p><progress max="100" value={uploadState.percent}/><span>{uploadState.name} · {uploadState.percent}%</span></div>}{failedUploads&&<button disabled={busy} onClick={()=>upload(failedUploads.files,failedUploads.blockIndex)}>Retry {failedUploads.files.length} failed / remaining uploads</button>}<label className="design-count-field">{t("Distinct jersey/apparel designs")}<input type="number" min="0" max="10000" step="1" value={p.designCount??''} disabled={busy} onChange={event=>setP({...p,designCount:event.target.value===''?null:event.target.valueAsNumber})}/><small>{t("Number of unique designs. Leave empty if unknown.")}</small></label><div className="studio-technical"><ProjectStorageInfo slug={original} dirty={projectDirty} state={statistics}/></div><details open className="editor-section"><summary>Gallery · {p.images.length} images</summary><div className="admin-images">{p.images.map((url, i) => <div key={url + String(i)} draggable={!busy} onDragStart={() => imageDrag.current = i} onDragEnd={()=>imageDrag.current=null} onDragOver={e => e.preventDefault()} onDrop={e => {
                e.preventDefault(); if (imageDrag.current !== null)
                    moveImage(imageDrag.current, i); imageDrag.current = null;
            }}><img draggable={false} src={mediaThumbnailUrl(url)} alt={'Slide ' + (i + 1)} /><span>{i === 0 ? t('Cover') : i + 1}</span><button aria-label={t("Move image earlier")} disabled={busy || !i} onClick={() => { const a = [...p.images];[a[i - 1], a[i]] = [a[i], a[i - 1]]; setP({ ...p, images: a }); }}>←</button><button aria-label={t("Move image later")} disabled={busy || i === p.images.length - 1} onClick={() => moveImage(i, i + 1)}>→</button><button aria-label={t("Remove image from project")} disabled={busy} onClick={() => setP({ ...p, images: p.images.filter((_, j) => j !== i) })}><T>{"Remove"}</T></button>{url.startsWith("/api/media/") && <button disabled={busy} onClick={async () => { setBusy(true); try { await downloadOriginal(url); } catch (error) { setMsg(error.message); } finally { setBusy(false); } }}><T>{"Download original"}</T></button>}</div>)}</div></details><div className="project-actions">{original&&<button disabled={busy} onClick={duplicate}>{t("Duplicate project")}</button>}<button className="solid-button" onClick={()=>save()} disabled={busy}>{t(busy ? 'Working…' : 'Save project')}</button>{original && <AlertDialog><AlertDialogTrigger asChild><button className="delete-project" disabled={busy}><T>{"Delete project"}</T></button></AlertDialogTrigger><AlertDialogContent className="delete-dialog"><AlertDialogTitle>{t("Delete project")}</AlertDialogTitle><AlertDialogDescription>{p.title} — {t("Delete this project? This removes it from the site.")}{(projectDirty||pendingUploads)&&" "+t("Current editor changes and pending uploads will be discarded.")}</AlertDialogDescription><AlertDialogFooter><AlertDialogCancel>{t("Cancel")}</AlertDialogCancel><AlertDialogAction onClick={remove}>{t("Delete project")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}{publishedProject && <a className="preview-link" href={'/projects/' + publishedProject.slug} target="_blank"><T>{"View published project ↗"}</T></a>}</div></section></div></>}
    {tab === 'Inquiries' && <BusinessStudio projects={list} model={business} busy={busy} setBusy={setBusy} draft={startCommission} notify={setMsg}/>}
    {['Settings','Seasonal Editions','Collections'].includes(tab) && <section className="settings-form"><h1>{t(tab==="Collections"?"Collections":tab==="Seasonal Editions"?"Seasonal Editions":"Website Settings")}</h1>
    {tab==="Settings"&&<><GalleryRotation settings={settings} onChange={setSettings} projects={list} disabled={!settingsReady||busy}/><HomepageHeroSettings settings={settings} onChange={setSettings} ready={settingsReady} disabled={busy} projects={list} savedSettings={savedSettings}/></>}{tab==="Collections"&&<AnnualEditor locale={locale}/>}{tab==="Collections"&&<CollectionStudio initialId={collectionId} settings={settings} onChange={setSettings} ready={settingsReady} disabled={busy} projects={list} onUpload={uploadCollectionAsset} savedSettings={savedSettings}/>} {tab==="Seasonal Editions"&&<SeasonalStudio initialEdition={initialEdition} settings={settings} onChange={setSettings} ready={settingsReady} disabled={busy} projects={list}/>}{tab==="Settings"&&<><details className="studio-disclosure"><summary>How working terms are published</summary><p className="admin-hint"><T>Services are always displayed. Legacy working terms stay stored but are not published until explicitly reviewed for the current policy.</T></p>
    <p className="admin-hint"><T>To publish custom terms, start with KRM-INFO-V2 on its own line, then a blank line. Use a heading and body for each section, separated by blank lines.</T></p></details>
    {settings.terms && !settings.terms.startsWith(termsMarker+'\n\n') && <p role="status"><T>Legacy terms detected. The approved working terms are currently displayed.</T></p>}
    <button type="button" disabled={!settingsReady || busy} onClick={() => setSettings({...settings,terms:approvedTermsText})}><T>Use approved terms in this draft</T></button><label><T>{"Public contact email"}</T><input disabled={!settingsReady || busy} type="email" value={settings.email} onChange={e => setSettings({ ...settings, email: e.target.value })} /></label><label><T>{"Working together"}</T><textarea disabled={!settingsReady || busy} rows={15} placeholder={t("Section title, then body. Separate sections with a blank line.")} value={settings.terms} onChange={e => setSettings({ ...settings, terms: e.target.value })} /></label><p><T>{"Inquiries are saved in your inbox. Automatic email notifications require a sending service to be connected."}</T></p></>}<div className="studio-save-bar"><button className="solid-button" disabled={!settingsReady || busy} onClick={saveSettings}><T>{"Save settings"}</T></button><small>{t(settingsReady&&JSON.stringify(settings)!==savedSettings?"Unsaved settings":"Saved settings")}</small></div></section>}</div></main>;
}
