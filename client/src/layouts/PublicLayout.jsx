import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

export default function PublicLayout({ children }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2.5 font-semibold text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-lg tracking-tight">AI Mock Practice</span>
          </Link>

          <nav className="flex items-center gap-3 text-sm font-medium text-slate-600">
            <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              Phase 1 Foundation
            </span>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        AI Mock Practice — Modular Three-Service Interview &amp; Coding Practice Platform
      </footer>
    </div>
  );
}
