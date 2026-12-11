import { ExternalLink } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import type { AppLanguage } from '../types/news.ts';

interface AtOptionsBannerProps {
  adKey: string;
  width: number;
  height: number;
  scriptSrc: string;
  label?: string;
}

export function AtOptionsBanner({
  adKey,
  width,
  height,
  scriptSrc,
  label = 'Advertisement',
}: AtOptionsBannerProps) {
  const srcDoc = useMemo(
    () => `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
    </style>
  </head>
  <body>
    <script>
      atOptions = {
        'key': '${adKey}',
        'format': 'iframe',
        'height': ${height},
        'width': ${width},
        'params': {}
      };
    </script>
    <script data-cfasync="false" src="${scriptSrc}"></script>
  </body>
</html>`,
    [adKey, width, height, scriptSrc],
  );

  return (
    <div className="flex flex-col items-center justify-center max-w-full overflow-x-auto py-2">
      <span className="text-[11px] text-stone-400 dark:text-stone-500 mb-1 tracking-wide">
        {label}
      </span>
      <iframe
        title={`${label} ${width}x${height}`}
        srcDoc={srcDoc}
        width={width}
        height={height}
        scrolling="no"
        frameBorder="0"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
        className="border-0 overflow-hidden block shrink-0 bg-stone-100/50 dark:bg-stone-900/40"
      />
    </div>
  );
}

export function NativeAdBlock({ lang }: { lang: AppLanguage }) {
  const injectedRef = useRef(false);
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (injectedRef.current || !hostRef.current) return;
    injectedRef.current = true;
    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('fetchpriority', 'high');
    script.setAttribute('data-cfasync', 'false');
    script.src = 'https://bicea.org/21/f59cf4c6efd4aa420d3460e6db56e69c';
    hostRef.current.appendChild(script);
  }, []);

  return (
    <section
      aria-label="Sponsored native content"
      ref={hostRef}
      className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#15191C] p-4"
    >
      <p className="text-[11px] text-stone-400 dark:text-stone-500 mb-2">
        {lang === 'bn' ? 'স্পন্সরড' : 'Sponsored'}
      </p>
      <div id="container-f59cf4c6efd4aa420d3460e6db56e69c" className="min-h-[80px]" />
    </section>
  );
}

export function SponsoredDirectLink({ lang }: { lang: AppLanguage }) {
  return (
    <a
      href="https://arwf.org/4/74d40aab1599e56044a28ed3fcf30a4f"
      target="_blank"
      rel="noopener noreferrer sponsored"
      className="block border border-stone-200 dark:border-stone-800 bg-[#F7F4EE] dark:bg-[#161B1F] p-4 hover:border-[#9A3412] dark:hover:border-[#E07A5F] transition-colors space-y-1.5"
    >
      <p className="text-[11px] text-stone-500 dark:text-stone-400">
        {lang === 'bn' ? 'স্পন্সরড পার্টনার' : 'Sponsored Partner'}
      </p>
      <div className="flex items-center justify-between gap-2">
        <span className="font-editorial-serif text-sm font-bold text-[#1C1917] dark:text-[#F2EFE9]">
          {lang === 'bn'
            ? 'বিশেষ অফার ও নির্বাচিত প্রতিবেদন দেখুন'
            : 'Explore Featured Partner Offers'}
        </span>
        <ExternalLink className="w-4 h-4 text-[#9A3412] dark:text-[#FDBA74] shrink-0" />
      </div>
    </a>
  );
}
