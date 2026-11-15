import { useState, type ComponentProps } from 'react';
import { Button, TextField } from '@/shared/ui';
import { useT } from '@/shared/lib/i18n';

/** Password input with the design's "Show" toggle. */
export function PasswordField(
  props: Omit<ComponentProps<typeof TextField>, 'type' | 'endAdornment'>,
) {
  const [shown, setShown] = useState(false);
  const { t } = useT();

  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      endAdornment={
        <Button
          variant="ghost"
          className="h-8 px-2"
          leadingIcon={shown ? 'eyeOff' : 'eye'}
          onClick={() => setShown((s) => !s)}
          aria-pressed={shown}
        >
          {shown ? t('hide', 'Hide') : t('show', 'Show')}
        </Button>
      }
    />
  );
}
