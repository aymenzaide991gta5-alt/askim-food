import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Askim Food runtime error:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetData = () => {
    try {
      const keys = [
        'askimMenu_v6',
        'askimCategories_v1',
        'askimBranches_v2',
        'askimCart_v2',
        'askimRandomBatches_v1',
        'askimOrders_v1',
        'askimLikes_v1',
        'askimComments_v1',
        'askimStoreSettings_v1',
      ];
      for (const k of keys) localStorage.removeItem(k);
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-2xl border border-[#f7e300]/50 bg-[#141414] p-6 text-center space-y-4 shadow-2xl">
            <h1 className="text-xl font-black text-[#f7e300]">عذراً، حدث خطأ أثناء فتح الصفحة</h1>
            <p className="text-sm text-neutral-300 leading-relaxed">
              قد تكون هناك بيانات قديمة محفوظة في المتصفح. جرّب إعادة تحميل الصفحة أو إعادة ضبط البيانات المحلية.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="rounded-lg bg-[#f7e300] px-5 py-2.5 text-sm font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
              >
                إعادة تحميل الصفحة
              </button>
              <button
                type="button"
                onClick={this.handleResetData}
                className="rounded-lg border border-white/20 bg-[#1d1d1d] px-5 py-2.5 text-sm font-bold text-white hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
              >
                مسح البيانات القديمة وإعادة التشغيل
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
