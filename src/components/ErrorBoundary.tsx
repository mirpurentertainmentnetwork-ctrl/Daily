import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Unexpected application error',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Daily Socializor boundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FBF9F5] dark:bg-[#0E1113] text-[#1C1917] dark:text-[#F2EFE9] p-6">
          <div className="max-w-lg w-full border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#15191C] p-8 space-y-4">
            <p className="text-xs tracking-widest uppercase text-stone-500 dark:text-stone-400">
              Daily Socializor
            </p>
            <h1 className="font-editorial-serif text-2xl font-bold">
              কিছু একটা সমস্যা হয়েছে / Something went wrong
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              সংযোগ বা ডেটা লোড করার সময় একটি ত্রুটি ঘটেছে। অনুগ্রহ করে পৃষ্ঠাটি পুনরায় লোড করুন।
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917] hover:opacity-90 transition-opacity"
            >
              পুনরায় লোড করুন / Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
