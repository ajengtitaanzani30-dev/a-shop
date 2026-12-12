'use client';

import React, { useState } from 'react';
import { FALLBACK_IMAGE, resolveImageUrl } from '@/lib/format';

interface ProductImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export default function ProductImage({ src, alt, className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const effectiveSrc = failed ? FALLBACK_IMAGE : resolveImageUrl(src);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={effectiveSrc}
      alt={alt}
      onError={() => {
        if (!failed) setFailed(true);
      }}
      className={`object-cover ${className}`}
      loading="lazy"
    />
  );
}
