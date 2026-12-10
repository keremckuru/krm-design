'use client';
import Image from 'next/image';
import { isUploadedImage, mediaImageUrl } from '@/lib/media';

const mediaLoader = ({ src, width }) => mediaImageUrl(src, width);

// Keep responsive sizes/preload/geometry; uploaded srcsets choose only the two
// persisted variants, behind the same current-publication authorization checks.
export default function MediaImage(props) {
  return <Image {...props} loader={isUploadedImage(props.src) ? mediaLoader : undefined} />;
}
