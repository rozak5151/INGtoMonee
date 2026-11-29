export function toCsv(items, separator) {
  const quote = (value) => '"' + String(value).replace(/"/g, '""') + '"';
  const lines = [["Data", "Kwota", "Konto", "Opis"].join(separator)];

  for (const item of items) {
    lines.push([
      item.date,
      (item.g / 100).toFixed(2),
      quote(item.acc),
      quote(item.desc),
    ].join(separator));
  }

  return lines.join("\r\n") + "\r\n";
}

export function makeFileName(items) {
  const dates = items.map((item) => item.date);
  const endDate = dates[0] !== dates[dates.length - 1]
    ? `_${dates[dates.length - 1]}`
    : "";
  return `monee-${dates[0]}${endDate}.csv`;
}
