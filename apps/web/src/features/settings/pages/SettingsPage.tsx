import { PageContainer, PageHeader } from '@/layouts';
import { useT, type Language } from '@/shared/lib/i18n';
import { Card, SegmentedControl, type SegmentOption } from '@/shared/ui';

const languageOptions: SegmentOption<Language>[] = [
  { value: 'en', label: 'English', icon: 'globe' },
  { value: 'fa', label: 'فارسی (Persian)', icon: 'languages' },
];

export function SettingsPage() {
  const { t, language, setLanguage } = useT();

  return (
    <PageContainer>
      <PageHeader
        eyebrow={t('settings', 'Settings')}
        title={t('settingsTitle', 'Settings')}
        subtitle={t('languageDesc', 'Choose your preferred language.')}
      />

      <div className="mt-8 max-w-xl">
        <Card padding="lg">
          <h2 className="text-heading text-ink font-medium">{t('language', 'Language')}</h2>
          <p className="text-body text-ink-muted mt-1">
            {t('languageDesc', 'Choose your preferred language.')}
          </p>
          <div className="mt-4">
            <SegmentedControl
              label={t('language', 'Language')}
              value={language}
              onChange={setLanguage}
              options={languageOptions}
              fullWidth
            />
          </div>
        </Card>
      </div>
    </PageContainer>
  );
}
