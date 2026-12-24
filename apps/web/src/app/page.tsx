import { INDIAN_STATES } from '@invoicelite/shared';
import { publicEnv } from '@/lib/env';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <section className="rounded-lg border border-border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
        <div className="inline-flex items-center rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
          Phase 0.2 — Monorepo Foundation
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          {publicEnv.NEXT_PUBLIC_APP_NAME}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-muted-foreground">
          Lightweight, GST-aware invoicing and payment follow-up SaaS for freelancers and small
          businesses in India.
        </p>

        <dl className="mt-8 grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              API Target
            </dt>
            <dd className="mt-1 font-mono text-sm">{publicEnv.NEXT_PUBLIC_API_URL}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              GST Jurisdictions Loaded
            </dt>
            <dd className="mt-1 text-sm font-medium">{INDIAN_STATES.length} States &amp; UTs</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Status
            </dt>
            <dd className="mt-1 text-sm font-medium">Foundation Ready</dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
