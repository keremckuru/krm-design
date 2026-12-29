export const steps={
  intro:['Introduction','İlk mesaj'],follow:['Follow-up','Takip'],
  proposal:['Proposal follow-up','Teklif sonrası'],last:['Final check-in','Son temas']
};
const services={
  'Kit design':['custom football jerseys','özel futbol formaları'],
  'Production Edition':['jersey designs with production-ready graphics','üretime hazır grafikleriyle forma tasarımları'],
  'Campaign Edition':['jersey designs and AI-assisted launch visuals','forma tasarımları ve yapay zekâ destekli lansman görselleri'],
  'Full Creative Package':['jerseys, production artwork and AI-assisted campaign visuals','forma, üretim grafikleri ve yapay zekâ destekli kampanya görselleri'],
  'Campaign Visualization':['AI-assisted campaign visuals for existing jerseys','mevcut formalar için yapay zekâ destekli kampanya görselleri'],
  'Merchandise design':['football merchandise','taraftar ürünleri'],
  'Art direction / visual identity':['visual identities for football teams','futbol takımları için görsel kimlikler']
};
export function initialDraft(form){
  const previous=form.outreach?.log?.[0]?.step;
  return {lang:'en',step:form.stage==='offer'?'proposal':previous==='follow'||previous==='proposal'?'last':
    form.stage==='sent'||previous==='intro'?'follow':'intro',line:'',slug:'',days:5};
}
export function writeMessage({name,company,service,channel},{lang,step,line,slug},projects){
  const tr=lang==='tr',email=channel==='email';
  const contact=name.trim(),org=company.trim()||contact;
  const title=org||(tr?'Ekibiniz':'Your team');
  const work=(services[service]||['football graphics','futbol grafikleri'])[tr?1:0];
  const subject=step==='proposal'?(tr?'Tasarım teklifi':'Design proposal'):
    step==='intro'?(tr?'Tasarım iş birliği':'Design collaboration'):(tr?'Tasarım planları':'Design plans');
  const greet=contact&&contact!==company.trim()?contact:'';
  const hello=tr?'Merhaba'+(greet?' '+greet:'')+',':'Hi '+(greet||'there')+',';
  const project=projects.find(p=>p.slug===slug&&p.published&&!p.deleted);
  const portfolio='https://krmdesign.vercel.app/projects';
  const reference=project?project.title+' — '+portfolio+'/'+encodeURIComponent(project.slug):
    step==='intro'?portfolio:'';
  const intro=tr?'Ben Kerem Can Kuru. KRM Design’da '+work+' tasarlıyorum.':
    'I’m Kerem Can Kuru, the designer behind KRM Design. I create '+work+'.';
  const ask={
    intro:tr?'Yeni sezon için dışarıdan tasarım desteği düşünüyor musunuz?':
      'Is '+(org||'your team')+' looking for design support for the upcoming season?',
    follow:tr?'Önceki mesajımla ilgili kısa bir sorum var. Yeni sezon tasarımları için kiminle görüşebilirim?':
      'Following up on my note about '+work+'. Who would be the right person to speak with about the next release?',
    proposal:tr?'Gönderdiğim teklifte kapsam veya teslim takvimiyle ilgili netleştirmemi istediğiniz bir konu var mı?':
      'Have you had a chance to review my proposal? I can clarify the scope or adjust the delivery schedule if that would help.',
    last:tr?'Şu an uygun bir dönem değilse burada bırakayım. İleride tasarım desteğine ihtiyaç duyarsanız bana bu kanaldan ulaşabilirsiniz.':
      'I’ll leave it here for now. If you need a designer for a future release, you can reach me here.'
  };
  const signature=email?(tr?'İyi çalışmalar,\n':'Best,\n')+'Kerem Can Kuru\nKRM Design':'';
  const opening=channel==='instagram'?(tr?'Ben Kerem, '+work+' tasarlıyorum.':'I’m Kerem. I design '+work+'.'):intro;
  const prompt=step==='intro'&&channel==='linkedin'?
    (tr?'Yeni sezon çalışmalarınızı yürüten kişiyle iletişime geçmeme yardımcı olabilir misiniz?':
      'Could you point me to the person who oversees design briefs at '+(org||'your organisation')+'?'):ask[step];
  const body=[hello,line.trim(),step==='intro'?opening:'',prompt,reference,signature].filter(Boolean).join(email?'\n\n':'\n');
  return {subject:email?(title+' — '+subject).slice(0,220):'',body};
}

export function recordContact(form,draft,today){
  const final=draft.step==='last';
  const when=new Date(today+'T12:00:00Z');
  when.setUTCDate(when.getUTCDate()+draft.days);
  const reminder=final?'':when.toISOString().slice(0,10);
  const entry={date:today,step:draft.step,channel:form.channel,subject:draft.subject,body:draft.body};
  return {...form,stage:form.stage==='research'?'sent':form.stage,last:today,reminder,
    outreach:{log:[entry,...(form.outreach?.log||[])].slice(0,6)}};
}
