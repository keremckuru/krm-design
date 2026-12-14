import Image from 'next/image';
import {T} from '@/components/preferences';
import home from '../../../about-assets/adana-demirspor/01-home-kit-detail.webp';
import away from '../../../about-assets/adana-demirspor/02-away-kit-action.webp';
import render from '../../../about-assets/uskup-1911/uskup-1911-ataturk-inspired-jersey.webp';

const work = {
  adana: {
    images:[[home,'Home kit match photograph'],[away,'Away kit match photograph']],
    url:'https://x.com/AdsKulubu/status/1819776140405346572', label:'Official kit reveal',
  },
  uskup: {
    images:[[render,'Atatürk-inspired jersey design render']],
    url:'https://x.com/uskupfk/status/1816025283511599534', label:'Official club announcement',
  },
};

export default function WorkArtwork({id}) {
  const item = work[id];
  if (!item) return null;
  return <div className="about-work-artwork" data-work-artwork={id}>
    <div className="about-work-artwork-images">{item.images.map(([source,caption])=><figure key={source.src}>
      <Image src={source} alt="" sizes="(max-width:767px) 94vw, 34vw" unoptimized/>
      <figcaption><T>{caption}</T></figcaption>
    </figure>)}</div>
    <a href={item.url} target="_blank" rel="noopener noreferrer"><T>{item.label}</T> ↗</a>
  </div>;
}
