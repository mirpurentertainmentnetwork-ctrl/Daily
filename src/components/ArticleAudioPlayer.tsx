import { Pause, Play, Square, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppLanguage } from '../types/news.ts';

interface ArticleAudioPlayerProps {
  title: string;
  body: string;
  lang: AppLanguage;
}

function splitIntoChunks(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const rawSentences = normalized.split(/(?<=[।.!?])\s+/);
  const chunks: string[] = [];
  let buffer = '';

  for (const sentence of rawSentences) {
    if (!sentence) continue;
    if ((buffer + ' ' + sentence).trim().length <= 220) {
      buffer = (buffer ? buffer + ' ' : '') + sentence;
    } else {
      if (buffer) chunks.push(buffer);
      if (sentence.length > 220) {
        const words = sentence.split(' ');
        let part = '';
        for (const w of words) {
          if ((part + ' ' + w).trim().length > 220) {
            if (part) chunks.push(part);
            part = w;
          } else {
            part = (part ? part + ' ' : '') + w;
          }
        }
        if (part) chunks.push(part);
        buffer = '';
      } else {
        buffer = sentence;
      }
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

export function ArticleAudioPlayer({ title, body, lang }: ArticleAudioPlayerProps) {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [rate, setRate] = useState<number>(1);
  const [chunkIndex, setChunkIndex] = useState<number>(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const cancelledRef = useRef(false);
  const rateRef = useRef(rate);
  rateRef.current = rate;

  const fullText = useMemo(() => {
    const cleanBody = body.trim();
    if (!cleanBody || cleanBody === title.trim()) return title;
    return `${title}. ${cleanBody}`;
  }, [title, body]);

  const chunks = useMemo(() => splitIntoChunks(fullText), [fullText]);

  useEffect(() => {
    if (!supported) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [supported]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (supported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [supported, fullText]);

  const selectedVoice = useMemo(() => {
    if (voices.length === 0) return null;
    const prefix = lang === 'bn' ? 'bn' : 'en';
    return (
      voices.find((v) => v.lang.toLowerCase() === (lang === 'bn' ? 'bn-bd' : 'en-us')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
      null
    );
  }, [voices, lang]);

  function speakChunk(index: number) {
    if (!supported || index >= chunks.length) {
      setStatus('idle');
      setChunkIndex(0);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = selectedVoice?.lang || (lang === 'bn' ? 'bn-BD' : 'en-US');
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = rateRef.current;

    utterance.onend = () => {
      if (cancelledRef.current) return;
      const next = index + 1;
      if (next < chunks.length) {
        setChunkIndex(next);
        speakChunk(next);
      } else {
        setStatus('idle');
        setChunkIndex(0);
      }
    };

    utterance.onerror = () => {
      if (cancelledRef.current) return;
      setStatus('idle');
    };

    window.speechSynthesis.speak(utterance);
  }

  function handlePlayPause() {
    if (!supported || chunks.length === 0) return;

    if (status === 'playing') {
      window.speechSynthesis.pause();
      setStatus('paused');
      return;
    }

    if (status === 'paused') {
      window.speechSynthesis.resume();
      setStatus('playing');
      return;
    }

    cancelledRef.current = false;
    window.speechSynthesis.cancel();
    setStatus('playing');
    setChunkIndex(0);
    speakChunk(0);
  }

  function handleStop() {
    if (!supported) return;
    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    setStatus('idle');
    setChunkIndex(0);
  }

  function handleCycleRate() {
    const nextRate = rate === 1 ? 1.25 : rate === 1.25 ? 0.9 : 1;
    setRate(nextRate);
    rateRef.current = nextRate;
    if (status === 'playing' && supported) {
      cancelledRef.current = true;
      window.speechSynthesis.cancel();
      window.setTimeout(() => {
        cancelledRef.current = false;
        speakChunk(chunkIndex);
      }, 60);
    }
  }

  if (!supported) {
    return null;
  }

  const progress =
    chunks.length > 0 && status !== 'idle'
      ? Math.round(((chunkIndex + 1) / chunks.length) * 100)
      : 0;

  const labelListen = lang === 'bn' ? 'সংবাদটি শুনুন' : 'Listen to article';
  const labelReading = lang === 'bn' ? 'পাঠ করা হচ্ছে...' : 'Reading aloud...';
  const labelPaused = lang === 'bn' ? 'বিরতি' : 'Paused';

  return (
    <div className="border border-stone-200 dark:border-stone-800 bg-[#F7F4EE] dark:bg-[#161B1F] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs font-medium text-[#1C1917] dark:text-[#F2EFE9]">
          <Volume2 className="w-4 h-4 text-[#9A3412] dark:text-[#FDBA74] shrink-0" />
          <span>
            {status === 'playing'
              ? labelReading
              : status === 'paused'
                ? labelPaused
                : labelListen}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayPause}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            {status === 'playing' ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'বিরতি' : 'Pause'}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>
                  {status === 'paused'
                    ? lang === 'bn'
                      ? 'চালু করুন'
                      : 'Resume'
                    : lang === 'bn'
                      ? 'শুনুন'
                      : 'Play'}
                </span>
              </>
            )}
          </button>

          {status !== 'idle' ? (
            <button
              type="button"
              onClick={handleStop}
              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Stop'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500 whitespace-nowrap shrink-0"
            >
              <Square className="w-3 h-3" />
              <span>{lang === 'bn' ? 'থামান' : 'Stop'}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleCycleRate}
            className="px-2.5 py-1.5 text-xs font-medium border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 tabular-nums hover:border-stone-500 whitespace-nowrap shrink-0"
          >
            {rate}x
          </button>
        </div>
      </div>

      {status !== 'idle' ? (
        <div className="w-full h-1 bg-stone-200 dark:bg-stone-800 overflow-hidden">
          <div
            className="h-full bg-[#9A3412] dark:bg-[#E07A5F] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
