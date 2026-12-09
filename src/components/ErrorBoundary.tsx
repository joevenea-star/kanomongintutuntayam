import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Ralat aplikasi berlaku.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = 'Berlaku masalah sambungan atau kebenaran pangkalan data.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          friendlyMessage = parsed.error.includes('Missing or insufficient permissions')
            ? 'Akses ditolak oleh peraturan keselamatan pangkalan data. Sila log masuk semula.'
            : parsed.error;
        }
      } catch {
        // Non-JSON error message fallback
      }

      return (
        <div className="fixed inset-0 z-50 bg-[#0F172A] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#FFFDF7] border-4 border-[#DC2626] rounded-3xl p-6 shadow-2xl text-center">
            <h1 className="font-display text-2xl font-bold text-[#991B1B] mb-2">
              Masalah Pangkalan Data
            </h1>
            <p className="text-sm text-[#374151] mb-5">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold cursor-pointer"
            >
              Muat Semula Aplikasi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
