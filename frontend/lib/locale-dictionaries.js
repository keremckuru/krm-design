import tr from './locales/tr.js';
import es from './locales/es.js';
import de from './locales/de.js';
import fr from './locales/fr.js';
import nb from './locales/nb.js';
import it from './locales/it.js';
import pt from './locales/pt.js';
import nl from './locales/nl.js';
import hr from './locales/hr.js';
import sv from './locales/sv.js';
import da from './locales/da.js';
import pl from './locales/pl.js';
import ja from './locales/ja.js';
import ko from './locales/ko.js';
import review from './locale-review.js';
const dictionaries={tr,es,de,fr,nb,it,pt,nl,hr,sv,da,pl,ja,ko};
const columns=['tr','es','de','fr','nb','it','pt','nl','hr','sv','da','pl','ja','ko'];
for(const [key,values] of Object.entries(review))columns.forEach((code,index)=>{dictionaries[code][key]=values[index];});
// Avoid literal machine translations of football/editorial and URL terminology.
const terminology={
    nl:{slug:'URL-identificatie','Kit design. Art direction.':'Tenueontwerp. Artdirection.','Original kit design':'Origineel tenueontwerp','Art direction / campaign':'Artdirection / campagne',Working:'Samen','together.':'werken.','Let’s':'Laten we','talk.':'praten.'},
    hr:{slug:'URL identifikator','EXIT PITCH':'NAPUSTI TEREN','Original kit design':'Originalni dizajn dresa',Working:'Radimo','together.':'zajedno.','Let’s':'Započnimo','talk.':'razgovor.'},
    sv:{slug:'URL-identifierare','Kit design. Art direction.':'Matchställsdesign. Art direction.','Original kit design':'Egen design av matchställ',Working:'Arbeta','together.':'tillsammans.','Let’s':'Låt oss','talk.':'prata.'},
    da:{slug:'URL-id','Original kit design':'Originalt trøjedesign','Download original':'Hent original','Footer navigation':'Navigation i sidefoden',Working:'Lad os','together.':'samarbejde.','Let’s':'Lad os','talk.':'tale sammen.'},
    pl:{slug:'Identyfikator URL','Original kit design':'Autorski projekt stroju',Working:'Pracujmy','together.':'razem.','Let’s':'Porozmawiajmy','talk.':'o projekcie.'},
    ja:{slug:'URL識別子','Original kit design':'オリジナルのユニフォームデザイン','Something Else':'その他',About:'スタジオについて','Working together':'制作のご案内',Working:'制作の','together.':'ご案内。','Not just':'ただの','a shirt.':'シャツではない。','A whole world.':'広がる世界。','Let’s':'まずは','talk.':'ご相談を。','Play keys off':'遊び用キー：オフ','Play keys on (Esc exits)':'遊び用キー：オン（Escで終了）','Reduced motion':'動きを抑制中','Pause motion':'動きを一時停止','Resume motion':'動きを再開'},
    ko:{slug:'URL 식별자','Original kit design':'오리지널 유니폼 디자인','Something Else':'기타',About:'소개','Working together':'협업 안내',Working:'협업','together.':'안내.','Not just':'단순한','a shirt.':'셔츠가 아닌,','A whole world.':'하나의 세계.','Let’s':'함께','talk.':'이야기해요.','Play keys off':'놀이 키: 꺼짐','Play keys on (Esc exits)':'놀이 키: 켜짐(Esc로 종료)'}
};
for(const [code,values] of Object.entries(terminology))Object.assign(dictionaries[code],values,{'Kit design':dictionaries[code]['Kit Design']});
const navigation={
    nl:['Home','Portfolio','Het archief','Over KRM','Info','Samenwerken','Contact'],
    hr:['Početna','Portfolio','Arhiv','O studiju','Informacije','Suradnja','Kontakt'],
    sv:['Hem','Portfolio','Arkivet','Om studion','Info','Samarbete','Kontakt'],
    da:['Forside','Portfolio','Arkivet','Om studiet','Info','Samarbejde','Kontakt'],
    pl:['Strona główna','Portfolio','Archiwum','O studiu','Informacje','Współpraca','Kontakt'],
    ja:['ホーム','ポートフォリオ','アーカイブ','スタジオについて','ご案内','制作のご案内','お問い合わせ'],
    ko:['홈','포트폴리오','아카이브','소개','안내','협업 안내','문의']
};
for(const [code,values] of Object.entries(navigation)){
    ['Home','Portfolio','The Archive','About','Info','Working together','Contact'].forEach((key,i)=>{dictionaries[code][key]=values[i];delete dictionaries[code][key+' ↗'];delete dictionaries[code][key+' ◎'];});
    dictionaries[code].Instagram='Instagram';dictionaries[code]['Instagram ↗']='Instagram ↗';
}
Object.assign(dictionaries.pl,{'Let’s':'Zacznijmy','talk.':'rozmowę.','Play keys off':'Skróty zabawy: wyłączone','Play keys on (Esc exits)':'Skróty zabawy: włączone (Esc kończy)'});
export default dictionaries;
