export const aboutMaster={
 pageLabel:'About',
 discipline:'Design & Software Engineering',
 established:'Independent creative practice since 2021.',
 practice:'Creative Practice',
 introduction:"I'm Kerem Can Kuru, an independent designer and software engineering student based in Edirne, Türkiye.",
 practiceBody:'Since 2021, my creative practice has spanned football apparel, esports jerseys, merchandise and visual identity, drawing from cultural heritage, contemporary fashion and graphic design.',
 range:'My work ranges from independent creative concepts to commissioned designs brought into production.',
 selected:'Selected Work & Recognition',
 competition:'Jersey Design Competition — 1st Place',
 adana:"First place in the club's jersey design competition, with winning designs brought into production and worn across two seasons.",
 football:'Football Apparel Design',
 uskup:"Designed multiple jerseys for the club, including a special edition inspired by Mustafa Kemal Atatürk's iconic sweater vest, which received widespread attention.",
 esportsTitle:'Esports & Merchandise',
 apparel:'Apparel & Merchandise Design',
 esports:'Created jersey and merchandise designs for various esports clubs, extending my creative practice beyond traditional football apparel.',
 developed:'Designed & Developed',
 platform:'KRM Design is where my creative and technical practices meet — an independent design archive, designed and developed by me.',
 platformBody:'The platform brings together my work in visual design and software engineering, creating a digital space for exploring football apparel, cultural references and creative concepts.',
 elsewhere:'Elsewhere / Contact',
 available:'Available for international collaborations.'
};
export const aboutWork=[
 {id:'adana',name:'Adana Demirspor',role:aboutMaster.competition,body:aboutMaster.adana},
 {id:'uskup',name:'Üsküp 1911 FK',role:aboutMaster.football,body:aboutMaster.uskup},
 {id:'esports',name:aboutMaster.esportsTitle,role:aboutMaster.apparel,body:aboutMaster.esports}
];
export function aboutProfile(value,kind){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.port)return null;
 if(kind==='linkedin'&&['linkedin.com','www.linkedin.com'].includes(u.hostname)&&/^\/in\/[a-zA-Z0-9_%\-]+\/?$/.test(u.pathname))return u.href;
 if(kind==='github'&&u.hostname==='github.com'&&/^\/[a-zA-Z0-9-]{1,39}\/?$/.test(u.pathname)&&!['login','signup','settings','explore','features','orgs','organizations','marketplace','pricing'].includes(u.pathname.split('/')[1].toLowerCase()))return u.href;
 }catch{}return null;
}
export function aboutSocials(env={}){return [
 {label:'Instagram',href:'https://instagram.com/krmdesign',external:true},
 {label:'LinkedIn',href:aboutProfile(env.ABOUT_LINKEDIN_URL,'linkedin'),external:true},
 {label:'GitHub',href:aboutProfile(env.ABOUT_GITHUB_URL,'github'),external:true},
 {label:'Contact',href:'/contact',external:false}
 ].filter(link=>link.href);}
export const aboutProjectSlugs=env=>Object.fromEntries(['adana','uskup','esports'].map(id=>[id,env[`ABOUT_${id.toUpperCase()}_PROJECT_SLUG`]||'']));
export function aboutProjectImages(projects,slugs){return Object.fromEntries(Object.entries(slugs).flatMap(([id,slug])=>{
 const p=projects.find(p=>p.slug===slug&&p.published&&!p.deleted);
 const src=p?.images?.[0];return src&&/^\/(api\/media\/[a-f0-9-]+\.webp|images\/[a-zA-Z0-9_-]+\.(webp|png|jpg))$/.test(src)?[[id,{slug:p.slug,title:p.title,src}]]:[];
 }));}
