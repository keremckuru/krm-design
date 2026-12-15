export const eggIds=['home','portfolio','about'];

export function normalizeEggs(value){
    if(!Array.isArray(value))return [];
    return eggIds.filter(id=>value.includes(id));
}

export function collectEgg(previous,id){
    return normalizeEggs([...normalizeEggs(previous),id]);
}

export function eggStorageKey(date=new Date()){
    const year=new Intl.DateTimeFormat('en',{
        year:'numeric',
        timeZone:'Europe/Istanbul'
    }).format(date);

    return 'krm-easter-hunt-'+year;
}