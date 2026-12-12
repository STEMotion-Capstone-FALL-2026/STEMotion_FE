import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[Root ErrorBoundary caught an unhandled error]:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-slate-900 text-slate-100 flex items-center justify-center p-6 select-none font-sans">
          <div className="max-w-lg w-full bg-slate-800 border border-slate-700 rounded-2xl p-8 shadow-2xl space-y-6 text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/30">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-extrabold text-white">
                Đã xảy ra sự cố hiển thị
              </h2>
              <p className="text-[13px] text-slate-400 leading-relaxed">
                Ứng dụng gặp một lỗi ngoài dự kiến trong quá trình xử lý giao diện hoặc phát video. Dữ liệu của bạn trên máy chủ vẫn an toàn.
              </p>
            </div>

            {this.state.error && (
              <details className="text-left text-[13px] text-slate-400">
                <summary className="cursor-pointer select-none font-semibold text-slate-300 hover:text-white">
                  Chi tiết kỹ thuật
                </summary>
                <div className="mt-2 p-3 bg-slate-950/80 border border-slate-800 rounded-xl overflow-x-auto max-h-36 custom-scrollbar">
                  <p className="text-[13px] font-mono text-rose-400 break-words font-semibold">
                    {this.state.error.name}: {this.state.error.message}
                  </p>
                </div>
              </details>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 bg-brand-600 hover:bg-brand-500 text-white rounded-xl text-[13px] font-bold flex items-center gap-2 shadow-lg shadow-brand-600/30 transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Tải lại trang</span>
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl text-[13px] font-bold flex items-center gap-2 transition-all cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Về trang chủ</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
