export function hasPendingEdits(project,settings,uploads){return Boolean(project||settings||uploads);}
export function projectDeparture({dirty,pendingUploads,confirm,persist}){
  if(!dirty&&!pendingUploads)return 'leave';
  const message=pendingUploads?'Failed uploads are not stored in local drafts. Leave these files and keep the recoverable edits?':'Leave these changes in this browser for recovery?';
  if(!confirm(message))return 'stay';
  if(dirty&&persist()!==true)return 'storage-unavailable';
  return 'leave';
}
export function editorSnapshot(saved,current){
  const confirmed=JSON.parse(saved);
  for(const key of ['order','updated','revision'])if(Object.hasOwn(current,key))confirmed[key]=current[key];
  return confirmed;
}
