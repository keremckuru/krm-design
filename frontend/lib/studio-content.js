// Owner-approved English master. No prices; package IDs are separate from labels.
export const aboutCopy = [
    'KRM Design is the independent creative practice of Kerem Can Kuru, exploring the intersection of football, fashion and visual culture.',
    'Since 2021, my work has reimagined football kits through cultural references, club heritage and contemporary design. From independent concepts to commissioned projects, each design is an exploration of identity beyond the pitch.',
    'My work has reached a community of approximately 29,000 followers, with selected designs brought into production for clubs including Adana Demirspor and FK Skopje.',
    'Based in Edirne, Türkiye. Available for international collaborations.'
];
export const services = [
    {id:'Kit design',name:'Kit Design',items:['Original football jersey design','Custom graphics, patterns and colorways','CLO 3D front and back renders','High-resolution design presentation','Two revision rounds']},
    {id:'Production Edition',name:'Production Edition',intro:'Everything in Kit Design, plus:',items:['Production-ready graphic artwork','Pattern artwork and color references','Logo and graphic placement',"Files adapted to the manufacturer's agreed technical requirements"],note:'Garment sewing patterns, factory engineering and manufacturing services are not included unless specifically agreed.'},
    {id:'Campaign Edition',name:'Campaign Edition',intro:'Everything in Kit Design, plus:',items:['AI-assisted campaign visualization','Creative direction for environments, models and atmosphere','Ten selected and reviewed final campaign images','Digital presentation suitable for launch and social media'],note:'Campaign visualizations are AI-assisted, not conventional photography.'},
    {id:'Full Creative Package',name:'Full Creative Package',items:['Original kit design','CLO 3D renders','Production-ready graphic artwork','Ten AI-assisted campaign images','Cohesive visual direction and launch presentation']}
];
export const additions = ['Additional AI-assisted campaign images','Additional CLO 3D render angles','Alternative colorways','Shorts and socks design','Additional revision rounds','Additional production artwork','Priority delivery, subject to availability'];
export const standalone = 'AI-assisted campaign visualization is also available as a standalone inquiry for existing jersey designs.';
export const workingTerms = [
    ['Creative process','Each project begins with a discussion of the brief, audience, identity, deliverables and intended use. Research and creative direction establish the foundation before design development begins.'],
    ['Pricing & quotations','Each project is quoted individually based on its creative scope, complexity, deliverables and timeline.','Proposals are tailored to clubs, independent brands and organisations of different sizes.','Share your brief to receive a personalised quotation.'],
    ['Revisions','Two revision rounds are included within the agreed project scope. Additional revisions or substantial scope changes are quoted separately.'],
    ['Payment & scheduling','A 50% initial payment is required to begin commissioned work. The remaining balance is due before final delivery.','Project timelines are agreed individually according to scope and availability.'],
    ['Deliverables & working files','Final deliverables are defined in each project proposal and may include high-resolution presentations, production-ready graphic artwork, color references and technical design sheets.','Editable working files, including Photoshop PSD and CLO 3D ZPRJ project files, are not included in the delivery.'],
    ['Usage rights','Commercial usage, ownership, exclusivity and other relevant rights are defined in the individual project agreement.'],
    ['AI-assisted visualization','Campaign imagery may use AI-assisted visualization as part of the creative process. Final images are individually selected and reviewed.','Visualization is distinct from real-world photography and physical product samples.'],
    ['Independent concepts','Self-initiated concepts are displayed alongside commissioned work. Independent concepts do not imply official affiliation with the referenced clubs or brands.']
];
export const termsMarker = 'KRM-INFO-V2';
export const approvedTermsText = termsMarker+'\n\n'+workingTerms.map(parts=>parts.join('\n')).join('\n\n');
export function resolveWorkingTerms(stored = '') {
    // Legacy settings remain stored/editable, but cannot contradict new policy accidentally.
    // An explicit owner-reviewed version marker opts custom text in.
    const value=stored.replace(/\r\n/g,'\n').trim();
    if (!value.startsWith(termsMarker+'\n\n')) return workingTerms;
    const sections=value.slice(termsMarker.length).trim().split(/\r?\n\s*\r?\n/).map(s=>s.split(/\r?\n/).filter(Boolean));
    return sections.length && sections.every(s=>s.length>1) ? sections : workingTerms;
}
export const inquiryServices = [...services.map(({id,name})=>({id,label:name})),{id:'Campaign Visualization',label:'Campaign Visualization'},{id:'Merchandise design',label:'Merchandise Design'},{id:'Art direction / visual identity',label:'Art Direction / Visual Identity'},{id:'Something else',label:'Something Else'}];
export const inquiryBudgets = ['Under €100','€100–€200','€200–€350','€350–€500','€500–€1,000','€1,000+','I would like a quote'];
export const inquiryServiceLabel = id => inquiryServices.find(service=>service.id===id)?.label || id;
