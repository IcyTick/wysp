const dateFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
export const formatEyebrowDate = (d = new Date()) => dateFmt.format(d).toUpperCase();
