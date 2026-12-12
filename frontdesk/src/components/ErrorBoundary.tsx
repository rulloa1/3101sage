import React from 'react';
import { IconBadge } from './AppIcon';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed.error) {
          friendly = `Database sync error (${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'collection'}): ${parsed.error}`;
        }
      } catch {
        // Plain message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-light-surface p-6">
          <div className="max-w-md w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3 text-light-primary">
              <IconBadge name="error_outline" tone="crimson" size="md" />
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Connection or Permission Issue
              </h1>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
