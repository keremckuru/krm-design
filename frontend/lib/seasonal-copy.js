import {expandedSeasonal,regionalBase} from './expanded-locales.js';
const editions=[
    'valentine','eid-fitr','spring','easter',
    'children','eid-adha','norway','summer',
    'autumn','republic','halloween','remembrance',
    'christmas','newyear'
];

const messages={
 en:[
  'For the love of the game','Eid Mubarak',
  'A new season blooms','Happy Easter',
  'The future belongs to children','Eid Mubarak',
  'Gratulerer med dagen — 17. mai','The art of summer',
  'A season of change','Happy Republic Day',
  'Football after dark','In memory of Mustafa Kemal Atatürk',
  'Merry Christmas','Happy New Year'
 ],
 tr:[
  'Futbol aşkına','Ramazan Bayramınız kutlu olsun',
  'Yeni bir mevsim çiçek açıyor','Mutlu Paskalyalar',
  'Gelecek çocuklarındır','Kurban Bayramınız kutlu olsun',
  'Norveç Anayasa Günü kutlu olsun — 17 Mayıs','Yazın sanatı',
  'Değişimin mevsimi','Cumhuriyet Bayramımız kutlu olsun',
  'Karanlıktan sonra futbol','Mustafa Kemal Atatürk’ü saygıyla anıyoruz',
  'Mutlu Noeller','Mutlu yıllar'
 ],
 nb:[
  'For kjærligheten til spillet','Eid mubarak',
  'En ny sesong blomstrer','God påske',
  'Fremtiden tilhører barna','Eid mubarak',
  'Gratulerer med dagen — 17. mai','Sommerens kunst',
  'En tid for forandring','Gratulerer med republikkens dag',
  'Fotball etter mørkets frembrudd','Til minne om Mustafa Kemal Atatürk',
  'God jul','Godt nytt år'
 ],
 de:[
  'Aus Liebe zum Spiel','Eid Mubarak',
  'Eine neue Jahreszeit erblüht','Frohe Ostern',
  'Die Zukunft gehört den Kindern','Eid Mubarak',
  'Alles Gute zum norwegischen Nationalfeiertag','Die Kunst des Sommers',
  'Eine Zeit des Wandels','Alles Gute zum Tag der Republik',
  'Fußball nach Einbruch der Dunkelheit','Im Gedenken an Mustafa Kemal Atatürk',
  'Frohe Weihnachten','Frohes neues Jahr'
 ],
 fr:[
  'Pour l’amour du jeu','Aïd Moubarak',
  'Une nouvelle saison fleurit','Joyeuses Pâques',
  'L’avenir appartient aux enfants','Aïd Moubarak',
  'Bonne fête nationale norvégienne','L’art de l’été',
  'Une saison de changement','Bonne fête de la République',
  'Le football après la tombée de la nuit','En mémoire de Mustafa Kemal Atatürk',
  'Joyeux Noël','Bonne année'
 ],
 es:[
  'Por amor al juego','Eid Mubarak',
  'Florece una nueva estación','Felices Pascuas',
  'El futuro pertenece a los niños','Eid Mubarak',
  'Feliz Día Nacional de Noruega','El arte del verano',
  'Una estación de cambio','Feliz Día de la República',
  'Fútbol al caer la noche','En memoria de Mustafa Kemal Atatürk',
  'Feliz Navidad','Feliz Año Nuevo'
 ],
 it:[
  'Per amore del gioco','Eid Mubarak',
  'Una nuova stagione fiorisce','Buona Pasqua',
  'Il futuro appartiene ai bambini','Eid Mubarak',
  'Buona festa nazionale norvegese','L’arte dell’estate',
  'Una stagione di cambiamento','Buona festa della Repubblica',
  'Il calcio dopo il tramonto','In memoria di Mustafa Kemal Atatürk',
  'Buon Natale','Felice anno nuovo'
 ],
 pt:[
  'Por amor ao jogo','Eid Mubarak',
  'Uma nova estação floresce','Feliz Páscoa',
  'O futuro pertence às crianças','Eid Mubarak',
  'Feliz Dia Nacional da Noruega','A arte do verão',
  'Uma estação de mudança','Feliz Dia da República',
  'Futebol depois do anoitecer','Em memória de Mustafa Kemal Atatürk',
  'Feliz Natal','Feliz Ano Novo'
 ],
 nl:[
  'Uit liefde voor het spel','Eid Mubarak',
  'Een nieuw seizoen bloeit','Vrolijk Pasen',
  'De toekomst is van de kinderen','Eid Mubarak',
  'Fijne Noorse nationale feestdag','De kunst van de zomer',
  'Een seizoen van verandering','Fijne Dag van de Republiek',
  'Voetbal na zonsondergang','Ter nagedachtenis aan Mustafa Kemal Atatürk',
  'Vrolijk kerstfeest','Gelukkig nieuwjaar'
 ],
 hr:[
  'Iz ljubavi prema igri','Bajram šerif mubarek olsun',
  'Cvjeta novo godišnje doba','Sretan Uskrs',
  'Budućnost pripada djeci','Bajram šerif mubarek olsun',
  'Sretan Dan državnosti Norveške','Umjetnost ljeta',
  'Vrijeme promjena','Sretan Dan Republike',
  'Nogomet nakon mraka','U spomen na Mustafu Kemala Atatürka',
  'Sretan Božić','Sretna Nova godina'
 ],
 sv:[
  'För kärleken till spelet','Eid mubarak',
  'En ny årstid blommar','Glad påsk',
  'Framtiden tillhör barnen','Eid mubarak',
  'Grattis Norge på nationaldagen','Sommarens konst',
  'En tid av förändring','Glad republikdag',
  'Fotboll efter mörkrets inbrott','Till minne av Mustafa Kemal Atatürk',
  'God jul','Gott nytt år'
 ],
 da:[
  'Af kærlighed til spillet','Eid mubarak',
  'En ny årstid blomstrer','God påske',
  'Fremtiden tilhører børnene','Eid mubarak',
  'Tillykke med Norges nationaldag','Sommerens kunst',
  'En tid med forandring','Glædelig republikkens dag',
  'Fodbold efter mørkets frembrud','Til minde om Mustafa Kemal Atatürk',
  'Glædelig jul','Godt nytår'
 ],
 pl:[
  'Z miłości do gry','Eid Mubarak',
  'Rozkwita nowa pora roku','Wesołych Świąt Wielkanocnych',
  'Przyszłość należy do dzieci','Eid Mubarak',
  'Wszystkiego najlepszego z okazji święta Norwegii','Sztuka lata',
  'Czas zmian','Wszystkiego najlepszego z okazji Dnia Republiki',
  'Piłka nożna po zmroku','Pamięci Mustafy Kemala Atatürka',
  'Wesołych Świąt','Szczęśliwego Nowego Roku'
 ],
 ja:[
  'フットボールへの愛','イード・ムバラク',
  '新しい季節の始まり','ハッピーイースター',
  '未来は子どもたちのもの','イード・ムバラク',
  'ノルウェー憲法記念日おめでとう','夏のアート',
  '変化の季節','共和国記念日おめでとう',
  '夜のフットボール','ムスタファ・ケマル・アタテュルクを偲んで',
  'メリークリスマス','明けましておめでとうございます'
 ],
 ko:[
  '축구를 향한 사랑','이드 무바라크',
  '새로운 계절이 피어나다','행복한 부활절',
  '미래는 아이들의 것','이드 무바라크',
  '노르웨이 제헌절을 축하합니다','여름의 예술',
  '변화의 계절','공화국의 날을 축하합니다',
  '어둠 속의 축구','무스타파 케말 아타튀르크를 추모하며',
  '메리 크리스마스','새해 복 많이 받으세요'
 ]
};

const culturalIds=[
    'ireland','oranje','football','croatia',
    'midsommar','muertos','anniversary'
];

const culturalMessages={
 en:["Happy St. Patrick’s Day","Happy King’s Day","World Football Day","Happy Croatian Statehood Day","Happy Midsummer","Memory blossoms","Celebrating KRM Design"],
 tr:["Aziz Patrick Günü kutlu olsun","Kral Günü kutlu olsun","Dünya Futbol Günü","Hırvatistan Devlet Günü kutlu olsun","Mutlu Midsommar","Anılar çiçek açar","KRM Design yıl dönümü"],
 es:["Feliz Día de San Patricio","Feliz Día del Rey","Día Mundial del Fútbol","Feliz Día Nacional de Croacia","Feliz solsticio de verano","La memoria florece","Celebrando KRM Design"],
 de:["Alles Gute zum St. Patrick’s Day","Frohen Königstag","Weltfußballtag","Alles Gute zum kroatischen Nationalfeiertag","Frohes Mittsommerfest","Die Erinnerung blüht","KRM Design feiert Jubiläum"],
 fr:["Joyeuse Saint-Patrick","Bonne fête du Roi","Journée mondiale du football","Bonne fête nationale croate","Joyeuse fête de Midsommar","La mémoire fleurit","Célébrons KRM Design"],
 nb:["God St. Patrick’s Day","Gratulerer med kongens dag","Verdens fotballdag","Gratulerer med Kroatias nasjonaldag","God midtsommer","Minnene blomstrer","Vi feirer KRM Design"],
 it:["Buon San Patrizio","Buona Festa del Re","Giornata mondiale del calcio","Buona festa nazionale croata","Buona festa di mezza estate","La memoria fiorisce","Festeggiamo KRM Design"],
 pt:["Feliz Dia de São Patrício","Feliz Dia do Rei","Dia Mundial do Futebol","Feliz Dia Nacional da Croácia","Feliz festa de verão","A memória floresce","Celebrando a KRM Design"],
 nl:["Fijne St. Patrick’s Day","Fijne Koningsdag","Wereldvoetbaldag","Fijne Kroatische nationale feestdag","Fijne midzomer","De herinnering bloeit","We vieren KRM Design"],
 hr:["Sretan Dan svetog Patrika","Sretan Kraljev dan","Svjetski dan nogometa","Sretan Dan državnosti","Sretna proslava ljeta","Sjećanje cvjeta","Slavimo obljetnicu KRM Designa"],
 sv:["Glad St. Patrick’s Day","Glad kungadag","Världsfotbollsdagen","Grattis Kroatien på nationaldagen","Glad midsommar","Minnet blomstrar","Vi firar KRM Design"],
 da:["Glædelig St. Patrick’s Day","Glædelig kongedag","Verdens fodbolddag","Tillykke med Kroatiens nationaldag","Glædelig midsommer","Mindet blomstrer","Vi fejrer KRM Design"],
 pl:["Wesołego Dnia Świętego Patryka","Wesołego Dnia Króla","Światowy Dzień Piłki Nożnej","Wszystkiego najlepszego z okazji święta Chorwacji","Radosnego święta lata","Pamięć rozkwita","Świętujemy KRM Design"],
 ja:["聖パトリックの日を祝して","キングスデーおめでとう","世界サッカーの日","クロアチアの国家記念日おめでとう","夏至祭おめでとう","思い出が花開く","KRM Designの周年記念"],
 ko:["성 패트릭의 날을 축하합니다","국왕의 날을 축하합니다","세계 축구의 날","크로아티아 국가의 날을 축하합니다","즐거운 한여름 축제","기억이 피어나다","KRM Design 기념일"]
};

export function seasonalTickerMessage(edition,locale='en',overrides={}){
    const custom=overrides[edition]?.[locale];

    if(typeof custom==='string'&&custom.trim()){
        return custom.trim().toLocaleUpperCase(locale);
    }

    const expanded=expandedSeasonal[locale]?.[edition];
    if(expanded)return expanded.toLocaleUpperCase(locale);
    if(Object.hasOwn(regionalBase,locale))locale=regionalBase[locale];
    const culturalIndex=culturalIds.indexOf(edition);

    if(culturalIndex>=0){
        const lang=Object.hasOwn(culturalMessages,locale)
            ?locale:'en';

        return culturalMessages[lang][culturalIndex]
            .toLocaleUpperCase(lang);
    }

    const index=editions.indexOf(edition);
    if(index<0) return '';
    const language=Object.hasOwn(messages,locale)?locale:'en';
    return messages[language][index].toLocaleUpperCase(language);
}