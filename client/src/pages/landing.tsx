import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Briefcase, Shield, Activity, BarChart3, ArrowRight } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="h-16 flex items-center justify-between gap-4 px-6 border-b border-border/50 bg-background/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <Activity className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display font-bold text-lg tracking-tight" data-testid="text-brand">Al Naboodah Projects</span>
        </div>
        <Button asChild data-testid="button-login-header">
          <a href="/api/login">Sign In</a>
        </Button>
      </header>

      <main className="flex-1 flex flex-col">
        <section className="flex-1 flex items-center justify-center px-6 py-16 md:py-24">
          <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <div className="space-y-4">
                <p className="text-sm font-semibold uppercase tracking-wider text-primary" data-testid="text-tagline">
                  Infrastructure PMO Platform
                </p>
                <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold text-foreground tracking-tight leading-tight" data-testid="text-hero-title">
                  Track, manage & deliver infrastructure projects
                </h1>
                <p className="text-lg text-muted-foreground max-w-lg" data-testid="text-hero-description">
                  End-to-end project lifecycle management with SLA tracking, financial impact analysis, and real-time RAG status monitoring.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Button size="lg" asChild data-testid="button-get-started">
                  <a href="/api/login" className="flex items-center gap-2">
                    Get Started
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FeatureCard
                icon={<Briefcase className="w-6 h-6 text-primary" />}
                title="Project Tracking"
                description="Monitor all infrastructure projects with RAG status and milestone tracking"
                testId="card-feature-tracking"
              />
              <FeatureCard
                icon={<BarChart3 className="w-6 h-6 text-primary" />}
                title="Financial Analysis"
                description="Track budgets, delay costs, and financial impacts in real-time"
                testId="card-feature-financial"
              />
              <FeatureCard
                icon={<Shield className="w-6 h-6 text-primary" />}
                title="SLA Compliance"
                description="Automated SLA monitoring with escalation alerts and accountability"
                testId="card-feature-sla"
              />
              <FeatureCard
                icon={<Activity className="w-6 h-6 text-primary" />}
                title="Live Dashboard"
                description="Real-time overview of project health, delays, and action items"
                testId="card-feature-dashboard"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/50 py-6 px-6 text-center">
        <p className="text-sm text-muted-foreground" data-testid="text-footer">Al Naboodah Projects PMO System</p>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description, testId }: { icon: React.ReactNode; title: string; description: string; testId: string }) {
  return (
    <Card className="rounded-2xl border shadow-sm" data-testid={testId}>
      <CardContent className="p-5 space-y-3">
        <div className="p-2.5 bg-primary/10 rounded-xl w-fit">{icon}</div>
        <h3 className="font-display font-semibold text-foreground text-sm">{title}</h3>
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
      </CardContent>
    </Card>
  );
}
