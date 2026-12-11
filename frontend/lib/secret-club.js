export const clubExperiences=[
 ['krm','Gravity Letters','krm'],['var','VAR Design Review','var'],['player','Retro Player','↑ ↑ ↓ ↓'],['space','Space Mode','space'],['fabric','Fabric Mode','footer'],['color','Color of the Day','footer'],['ticket','Match Ticket','ticket'],['lights','Floodlights','lights'],['retro','Retro Broadcast','retro'],['red','Red Card','red'],['design','Deconstruct','design']
];
export function validDiscoveries(value){return Array.isArray(value)?[...new Set(value.filter(id=>clubExperiences.some(([key])=>key===id)))]:[];}
