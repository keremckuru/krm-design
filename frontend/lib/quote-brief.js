// Public choices only. Pricing is determined exclusively by the server.
export const clients = ['club', 'brand', 'esports', 'individual'];
export const imageCounts = [1, 3, 5, 10, 20];
export const kitServices = ['Kit design', 'Production Edition', 'Campaign Edition', 'Full Creative Package'];
export const visualService = 'Campaign Visualization';

export function serviceFor({visual, production, campaign}) {
    if (visual) return visualService;
    return kitServices[Number(production) + 2 * Number(campaign)];
}

export function initialBrief() {
    return {
        client: 'club', visual: false, production: false, campaign: false,
        designs: 1, images: 10, timing: 'standard', deadline: '',
        budget: 'I would like a quote', name: '', email: '', company: '', message: ''
    };
}

export function briefPayload(draft, reference, website) {
    const {name,email,company,budget,message,deadline,client,timing} = draft;
    return {
        name:name.trim(),email:email.trim(),company:company.trim(),message:message.trim(),
        service:serviceFor(draft),budget,deadline,website,
        ...(reference ? {referenceSlug:reference.slug} : {}),
        brief:{client,timing,count:draft.visual ? draft.images : Number(draft.designs)}
    };
}
