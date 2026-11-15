import { formatPersianLong } from './dates';

const dateFmtEn = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

export const formatEyebrowDate = (d = new Date(), lang = 'en') =>
  lang === 'fa' ? formatPersianLong(d) : dateFmtEn.format(d).toUpperCase();
