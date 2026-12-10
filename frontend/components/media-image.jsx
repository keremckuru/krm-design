'use client';
import Image from 'next/image';
import { isUploadedImage, mediaImageUrl } from '@/lib/media';

const mediaLoader = ({ src, width }) => mediaImageUrl(src, width);

// Keep Next's responsive sizes, preload and image geometry without sending
// visibility-controlled bytes into its public optimizer cache.
export default function MediaImage(props) {
  return <Image {...props} loader={isUploadedImage(props.src) ? mediaLoader : undefined} />;
}
