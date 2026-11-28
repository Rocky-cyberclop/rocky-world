import type { ReactNode } from 'react';
import { resultTone } from '../format';

export function TopBar({ title, back, actions }: { title: ReactNode; back?: string; actions?: ReactNode }) {
  return (
    <header className="topbar">
      {back !== undefined && (
        <a className="btn icon" href={back} aria-label="Back">
          ←
        </a>
      )}
      <h1>{title}</h1>
      <div className="topbar-actions">{actions}</div>
    </header>
  );
}

export function Badge({ children, tone = '' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function ResultBadge({ result }: { result: string }) {
  return <Badge tone={resultTone(result)}>{result}</Badge>;
}

export function ErrorBox({ error }: { error: string | null }) {
  return error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
}

export function Warnings({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="warning" role="status">
      {items.map((w) => (
        <p key={w}>⚠ {w}</p>
      ))}
    </div>
  );
}

export function Loading() {
  return (
    <div className="loading">
      <div className="spinner" aria-hidden /> Loading…
    </div>
  );
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
