// Called only on the exact public analytics ingestion route.
// Never forward browser-provided internal authorization headers.
export function analyticsGeoHeaders(request,path,env=process.env){
 if(request.method!=='POST'||path.length!==2||path[0]!=='analytics'||path[1]!=='view'||env.VERCEL!=='1'||env.VERCEL_ENV!=='production')return {};
 const key=env.ANALYTICS_GEO_PROXY_SECRET;
 const country=request.headers.get('x-vercel-ip-country');
 if(!/^[a-f0-9]{64}$/i.test(key||'')||!/^[A-Z]{2}$/.test(country||''))return {};
 return {'x-krm-analytics-key':key,'x-krm-analytics-country':country};
}
