import { INDIAN_STATES } from '@invoicelite/shared';
import { AppShell } from '@/components/shell/app-shell';
import { DesignSystemPreview } from '@/components/shell/design-system-preview';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { publicEnv } from '@/lib/env';

export default function HomePage() {
  return (
    <AppShell appName={publicEnv.NEXT_PUBLIC_APP_NAME}>
      <section id="workspace" className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="secondary">Phase 0.3 — Design System Foundation</Badge>
              <Badge variant="outline">{INDIAN_STATES.length} GST Jurisdictions Ready</Badge>
            </div>
            <CardTitle className="pt-2 text-2xl sm:text-3xl">
              {publicEnv.NEXT_PUBLIC_APP_NAME}
            </CardTitle>
            <CardDescription className="max-w-2xl text-base">
              Lightweight, GST-aware invoicing and payment follow-up SaaS for freelancers and small
              businesses in India.
            </CardDescription>
          </CardHeader>
          <CardContent id="status">
            <dl className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  API Target
                </dt>
                <dd className="mt-1 font-mono text-sm">{publicEnv.NEXT_PUBLIC_API_URL}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Theme Modes
                </dt>
                <dd className="mt-1 text-sm font-medium">Light / Dark / System</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Overlay Layer
                </dt>
                <dd className="mt-1 text-sm font-medium">Independent &amp; Modular</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <DesignSystemPreview />
      </section>
    </AppShell>
  );
}
