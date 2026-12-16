'use client';

import {useId,useMemo,useState,useRef,useEffect} from 'react';
import {findTeamSuggestions} from '../lib/team-suggestions';
import {useAdminPreferences} from './admin-language';

export default function TeamSuggestionField({value,suggestions,onChange,onSelect,disabled}) {
  const {t,locale}=useAdminPreferences(),id=useId(),listId=id+'-options';
  const [open,setOpen]=useState(false),[active,setActive]=useState(-1);
  const listRef=useRef(null);
  const matches=useMemo(()=>findTeamSuggestions(suggestions,value,locale),[suggestions,value,locale]);
  const visible=Boolean(open&&!disabled&&matches.length);
  const activeIndex=visible&&active>=0&&active<matches.length?active:-1;
  useEffect(()=>{
    if(activeIndex>=0)listRef.current?.children[activeIndex]?.scrollIntoView({block:'nearest'});
  },[activeIndex]);
  function close(){setOpen(false);setActive(-1);}
  function choose(item){onSelect(item);close();}
  function keydown(event){
    if(event.nativeEvent.isComposing)return;
    if(event.key==='Escape'){
      // Do not let dismissing team suggestions trigger the workspace's global
      // Escape shortcut (which can close the current project).
      event.stopPropagation();close();return;
    }
    if(event.key==='Tab'){close();return;}
    if(!matches.length)return;
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();setOpen(true);
      setActive(previous=>event.key==='ArrowDown'?(previous+1)%matches.length:(previous<=0?matches.length-1:previous-1));return;
    }
    if(event.key==='Enter'&&activeIndex>=0){
      event.preventDefault();choose(matches[activeIndex]);
    }
  }
  return <div className="team-suggestion-field">
    <label htmlFor={id}><span>{t('team')}</span><input id={id} type="text" role="combobox"
      autoComplete="off" maxLength={100} value={value??''} disabled={disabled}
      aria-autocomplete="list" aria-expanded={visible} aria-controls={visible?listId:undefined}
      aria-activedescendant={activeIndex>=0?listId+'-'+activeIndex:undefined}
      onFocus={()=>setOpen(true)} onBlur={close}
      onChange={event=>{onChange(event.target.value);setOpen(true);setActive(-1);}}
      onKeyDown={keydown}/></label>
    {visible&&<ul ref={listRef} id={listId} className="team-suggestion-list" role="listbox" aria-label={t('Previously used teams')}>
      {matches.map((item,index)=><li key={item.key} id={listId+'-'+index} role="option" aria-selected={activeIndex===index}
        onPointerDown={event=>event.preventDefault()} onClick={()=>choose(item)}>
        <span>{item.team}</span>{item.country&&<small>{t(item.country)}</small>}
      </li>)}
    </ul>}
  </div>;
}
