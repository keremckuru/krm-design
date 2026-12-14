const pages=new Set(['/','/projects','/world','/about','/info','/contact']);
export function analyticsPath(path){return pages.has(path)||/^\/projects\/[a-z0-9-]{1,100}$/.test(path);}
