const MINUTES_OPTIONS = { useGrouping: false };
const SECONDS_OPTIONS = { minimumIntegerDigits: 2, minimumFractionDigits: 2, maximumFractionDigits: 2 };

export function formatRaceTime(seconds, number) {
  const hundredths = Math.round(seconds * 100);
  const minutes = number(Math.floor(hundredths / 6000), MINUTES_OPTIONS);
  const remainder = number(hundredths % 6000 / 100, SECONDS_OPTIONS);
  return `${minutes}:${remainder}`;
}
