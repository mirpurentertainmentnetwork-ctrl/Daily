import { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface NewsImageProps {
  src: string;
  alt: string;
  className?: string;
  title?: string;
}

export function NewsImage({ src, alt, className = '', title }: NewsImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-stone-100 dark:bg-[#191E22] text-stone-500 dark:text-stone-400 border border-stone-200 dark:border-stone-800 p-6 text-center ${className}`}
      >
        <Newspaper className="w-7 h-7 mb-2 opacity-60" strokeWidth={1.5} />
        {title ? (
          <p className="font-editorial-serif text-sm font-medium line-clamp-2 max-w-xs text-stone-700 dark:text-stone-300">
            {title}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
