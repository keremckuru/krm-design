'use client';
import Image from 'next/image';
import { isUploadedImage, mediaImageUrl, publicMediaThumbnailUrl } from '@/lib/media';

// Keep responsive sizes/preload/geometry; uploaded srcsets choose only the two
// persisted variants, behind the same current-publication authorization checks.
export default function MediaImage(props) {
  if (!isUploadedImage(props.src)) return <Image {...props} />;
  const {priority,preload,...rest} = props;
  return <picture style={{display:'contents'}}>
    <source media="(max-width: 767px)" srcSet={publicMediaThumbnailUrl(props.src)} />
    <Image {...rest} src={mediaImageUrl(props.src,1800)} unoptimized loading={priority || preload ? 'eager' : props.loading || 'lazy'} fetchPriority={priority || preload ? 'high' : props.fetchPriority} />
  </picture>;
}
