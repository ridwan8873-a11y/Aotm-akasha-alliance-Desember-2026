import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let friendly = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        if (String(parsed.error).includes('insufficient permissions') || String(parsed.error).includes('PERMISSION_DENIED')) {
          friendly = 'Access denied by server security policy. Please confirm your administrator sign-in status.';
        } else {
          friendly = String(parsed.error);
        }
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#061126] p-6 text-slate-100">
          <div className="w-full max-w-md rounded-2xl border border-[#C8A24A]/25 bg-[#0B1D3A] p-8 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-white">
              Unable to Display View
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#C8A24A] px-5 py-2.5 text-sm font-semibold text-[#061126] transition-colors hover:bg-[#DFC072]"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
