import React, {useState} from 'react';
import {Disc3} from 'lucide-react';
import {sanitizeImageUrl} from '../utils/cryptoStorage';

interface ArtworkProps {
  src?: string;
  alt: string;
  tone?: string;
  className?: string;
  iconSize?: number;
}

export const Artwork: React.FC<ArtworkProps> = ({
  src,
  alt,
  tone = '#10b981',
  className = 'w-12 h-12 rounded-xl',
  iconSize = 20,
}) => {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeImageUrl(src);

  if (!safeSrc || failed) {
    return (
      <div
        className={`relative overflow-hidden flex items-center justify-center shrink-0 bg-zinc-200 dark:bg-zinc-800 ${className}`}
        style={{
          backgroundImage: `radial-gradient(circle at 25% 25%, ${tone}38, transparent 70%), linear-gradient(135deg, ${tone}22 0%, rgba(24,24,27,0.85) 100%)`,
        }}
        aria-label={alt}
      >
        <Disc3
          size={iconSize}
          className="text-zinc-600 dark:text-zinc-300 opacity-80"
          strokeWidth={1.75}
        />
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover shrink-0 bg-zinc-200 dark:bg-zinc-800 ${className}`}
    />
  );
};
