const calendar = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
});

export const annualEditions = [
    {id:'ireland',month:3,start:17,end:17},
    {id:'oranje',month:4,rule:'kings-day'},
    {id:'football',month:5,start:25,end:25},
    {id:'croatia',month:5,start:30,end:30},
    {id:'midsommar',month:6,rule:'midsummer'},
    {id:'muertos',month:11,start:1,end:2},
    {id:'anniversary',month:12,start:15,end:15,fromYear:2027},
    {id:'children',month:4,start:23,end:23},
    {id:'norway',month:5,start:17,end:17},
    {id:'easter',year:2027,month:3,start:27,end:29},
    {id:'easter',year:2027,month:5,start:1,end:3},
    {id:'valentine',month:2,start:14,end:14},
    {id:'eid-fitr',year:2027,month:3,start:8,end:11},
    {id:'spring',month:3,start:21,end:31},
    {id:'eid-adha',year:2027,month:5,start:15,end:19},
    {id:'summer',month:6,start:21,end:30},
    {id:'autumn',month:9,start:22,end:30},
    {id:'republic',month:10,start:29,end:29},
    {id:'halloween',month:10,start:30,end:31},
    {id:'remembrance',month:11,start:10,end:10},
    {id:'christmas',month:12,start:20,end:30},
    {id:'newyear',month:12,start:31,end:31},
    {id:'newyear',month:1,start:1,end:1}
];

export const seasonalModes = [
    'off',
    ...new Set(annualEditions.map(e=>e.id))
];

function matchesEdition(e,year,month,day,overrides={}){
    const date=[
        String(year).padStart(4,'0'),
        String(month).padStart(2,'0'),
        String(day).padStart(2,'0')
    ].join('-');

    const ranges=(overrides[e.id]||[]).filter(
        range=>range.start.slice(0,4)===String(year)
    );

    if(ranges.length){
        return ranges.some(
            range=>date>=range.start&&date<=range.end
        );
    }

    if(e.year && e.year!==year) return false;
    if(e.fromYear && year<e.fromYear) return false;
    if(e.month!==month) return false;

    let start=e.start,end=e.end;

    const weekday=d=>new Date(
        Date.UTC(year,month-1,d)
    ).getUTCDay();

    if(e.rule==='kings-day'){
        start=end=weekday(27)===0?26:27;
    }

    if(e.rule==='midsummer'){
        start=19+(5-weekday(19)+7)%7;
        end=start+1;
    }

    return day>=start && day<=end;
}

export function seasonalEdition(date=new Date(),mode='auto',disabled=[],overrides={}){
    if(mode==='off') return '';
    if(seasonalModes.includes(mode)) return mode;

    const parts=Object.fromEntries(
        calendar.formatToParts(date).map(p=>[p.type,p.value])
    );

    const year=Number(parts.year);
    const month=Number(parts.month);
    const day=Number(parts.day);

    return annualEditions.find(e=>matchesEdition(e,year,month,day,overrides)&&!disabled.includes(e.id))?.id || '';
}