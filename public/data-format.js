const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const scalar = value => ["string", "number"].includes(typeof value) || value === null;
const table = value => record(value) && Array.isArray(value.dates) && value.dates.every(scalar)
  && Array.isArray(value.rows) && value.rows.every(row => record(row) && scalar(row.label)
    && Array.isArray(row.vals) && row.vals.every(scalar));

export function isMeasurementData(data) {
  return record(data) && Object.keys(data).length > 0 && Object.entries(data).every(([year, season]) =>
    year.trim() && !["__proto__", "prototype", "constructor"].includes(year) && record(season)
    && ["bol", "lof"].every(key => Array.isArray(season[key]) && season[key].every(table))
    && table(season.weer) && record(season.ekstra)
    && ["stand", "gewigte", "water", "vrot"].every(key => Array.isArray(season.ekstra[key]) && season.ekstra[key].every(record))
    && (season.uieloop === undefined || (Array.isArray(season.uieloop)
      && season.uieloop.every(item => record(item) && table(item.ekstraWeer)))));
}
