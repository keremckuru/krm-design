'use client';
import Image from 'next/image';
import {useEffect,useRef,useState} from 'react';
import {usePreferences} from './preferences';
import { isUploadedImage, mediaImageUrl, publicMediaThumbnailUrl } from '@/lib/media';

// Keep responsive sizes/preload/geometry; uploaded srcsets choose only the two
// persisted variants, behind the same current-publication authorization checks.
export default function MediaImage(props) {
  const {t}=usePreferences(),image=useRef(null),[failed,setFailed]=useState(false);
  useEffect(()=>{const node=image.current;setFailed(Boolean(node?.complete&&!node.naturalWidth));},[props.src]);
  const imageProps={...props,ref:image,onError:event=>{setFailed(true);props.onError?.(event);}};
  if(failed)return <span className="creative-missing" role="img" aria-label={t('Image unavailable')}>{t('Image unavailable')}</span>;
  if (!isUploadedImage(props.src)) return <Image {...imageProps} />;
  const {priority,preload,...rest} = props;
  return <picture style={{display:'contents'}}>
    <source media="(max-width: 767px)" srcSet={publicMediaThumbnailUrl(props.src)} />
    <Image {...rest} ref={image} onError={imageProps.onError} src={mediaImageUrl(props.src,1800)} unoptimized loading={priority || preload ? 'eager' : props.loading || 'lazy'} fetchPriority={priority || preload ? 'high' : props.fetchPriority} />
  </picture>;
}
