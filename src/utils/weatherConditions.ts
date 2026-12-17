export function formatConditionLt(code: string | null | undefined): string {
  switch (code) {
    case 'clear':
      return 'Giedra';
    case 'partly-cloudy':
      return 'Mažai debesuota';
    case 'cloudy-with-sunny-intervals':
      return 'Debesuota su pragiedruliais';
    case 'cloudy':
      return 'Debesuota';
    case 'thunder':
      return 'Perkūnija';
    case 'isolated-thunderstorms':
      return 'Trumpas lietus su perkūnija';
    case 'thunderstorms':
      return 'Lietus su perkūnija';
    case 'heavy-rain-with-thunderstorms':
      return 'Smarkus lietus su perkūnija';
    case 'light-rain':
      return 'Nedidelis lietus';
    case 'rain':
      return 'Lietus';
    case 'heavy-rain':
      return 'Smarkus lietus';
    case 'light-sleet':
      return 'Nedidelė šlapdriba';
    case 'sleet':
      return 'Šlapdriba';
    case 'freezing-rain':
      return 'Lijundra';
    case 'hail':
      return 'Kruša';
    case 'light-snow':
      return 'Nedidelis sniegas';
    case 'snow':
      return 'Sniegas';
    case 'heavy-snow':
      return 'Smarkus sniegas';
    case 'fog':
      return 'Rūkas';
    default:
      return 'Nenurodyta';
  }
}

export function formatUtcToLt(utcString: string): string {
  if (!utcString) return '—';
  const iso = utcString.replace(' ', 'T') + 'Z';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return utcString;
  return new Intl.DateTimeFormat('lt-LT', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Vilnius',
  }).format(date);
}

export function formatCoordinates(lat: number, lng: number): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}
