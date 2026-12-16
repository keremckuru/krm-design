'use client';
import Image from 'next/image';
import {useMediaRecovery} from './use-media-recovery';
import {mediaPlaceholderStyle} from '@/lib/media-placeholder';
import {usePreferences} from './preferences';
import { isUploadedImage, mediaImageUrl, publicMediaThumbnailUrl } from '@/lib/media';

// Keep responsive sizes/preload/geometry; uploaded srcsets choose only the two
// persisted variants, behind the same current-publication authorization checks.
export default function MediaImage(props) {
  return <RecoveringImage key={props.src} {...props}/>;
}
function RecoveringImage(props) {
  const {t}=usePreferences(),{image,fallback,failed,onError}=useMediaRecovery(props.src);
  const {thumbnailOnly:ignoredThumbnailOnly,...nativeProps}=props;
  const imageProps={...nativeProps,ref:image,onError:event=>{onError(event);props.onError?.(event);}};
  if(failed)return <span className={`creative-missing${props.className?' '+props.className:''}`} style={mediaPlaceholderStyle(props)} role="img" aria-label={t('Image unavailable')}>{t('Image unavailable')}</span>;
  if (!isUploadedImage(props.src)) return <Image {...imageProps} />;
  const {priority,preload,thumbnailOnly,...rest} = props;
  return <picture style={{display:'contents'}}>
    {!fallback && !thumbnailOnly && <source media="(max-width: 767px)" srcSet={publicMediaThumbnailUrl(props.src)} />}
    <Image {...rest} ref={image} onError={imageProps.onError} src={fallback || mediaImageUrl(props.src,thumbnailOnly?600:1800)} unoptimized loading={priority || preload ? 'eager' : props.loading || 'lazy'} fetchPriority={priority || preload ? 'high' : props.fetchPriority} />
  </picture>;
}
