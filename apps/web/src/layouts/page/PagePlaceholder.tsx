import { Card } from '@/shared/ui';
import { PageContainer } from './PageContainer';
import { PageHeader } from './PageHeader';

/** Temporary stand-in for feature pages (replaced as each feature is built). Not a design. */
export function PagePlaceholder({
  title,
  screen,
  subtitle,
}: {
  title: string;
  screen: string;
  subtitle?: string;
}) {
  return (
    <PageContainer>
      <PageHeader title={title} subtitle={subtitle} />
      <Card className="mt-8 max-w-xl" padding="lg">
        <p className="text-caption text-ink-muted uppercase tracking-wide">Placeholder</p>
        <p className="text-body text-ink mt-2">
          This page is built in a later phase. Reference:{' '}
          <span className="text-lavender">{screen}</span>
        </p>
      </Card>
    </PageContainer>
  );
}
