/**
 * Realistic Indian Seasonal Weather Generator
 * Models latitude, elevation lapse-rate (~6.5 C/km), coastal humidity,
 * month-of-year seasonality, and diurnal hour-of-day temperature/humidity cycles.
 */

export function expectedSeaLevelTempC(lat, month, hour) {
  // Base annual mean at sea level: warmer near equator (lat 10 -> 28.5 C), cooler north (lat 32 -> 23 C)
  const annualMean = 31.5 - lat * 0.27;
  // Seasonal swing: stronger in northern plains, gentle on southern coast
  const seasonalAmp = Math.max(2.5, (lat - 8) * 0.42);
  // Peak summer around May (month 5), coolest around Jan (month 1)
  const seasonFactor = Math.cos(((month - 5.5) / 12) * 2 * Math.PI);
  const seasonalMean = annualMean + seasonalAmp * seasonFactor;

  // Diurnal swing: coolest at 05:00, warmest at 14:30
  const diurnalAmp = Math.max(2.8, (lat - 6) * 0.25);
  const diurnalFactor = Math.cos(((hour - 14.5) / 24) * 2 * Math.PI);

  return seasonalMean + diurnalAmp * diurnalFactor;
}

export function expectedStationBaseline(station, month, hour) {
  const seaTemp = expectedSeaLevelTempC(station.lat, month, hour);
  const elevKm = (station.elevation_m || 0) / 1000;
  const tempTypical = Number((seaTemp - elevKm * 6.5).toFixed(2));

  // Barometric formula for station pressure (hPa)
  const presTypical = Number(
    (1013.25 * Math.pow(1 - 2.25577e-5 * (station.elevation_m || 0), 5.25588)).toFixed(2)
  );

  // Coastal & monsoon humidity profile
  const isCoastal = ['Mumbai', 'Chennai', 'Kochi', 'Panaji', 'Kolkata', 'Bhubaneswar'].some((c) =>
    station.name.includes(c)
  );
  const isArid = ['Jaipur', 'Jodhpur', 'Ahmedabad', 'Leh'].some((c) => station.name.includes(c));
  const isMonsoon = month >= 6 && month <= 9;

  let baseHum = isCoastal ? 76 : isArid ? 38 : 56;
  if (isMonsoon) baseHum += 18;
  // Humidity moves inversely to diurnal temperature
  const diurnalHumOffset = -Math.cos(((hour - 14.5) / 24) * 2 * Math.PI) * 11;
  const humTypical = Number(Math.max(18, Math.min(94, baseHum + diurnalHumOffset)).toFixed(1));

  return {
    temperature: { typical_value: tempTypical, spread: isCoastal ? 1.8 : 2.6 },
    pressure: { typical_value: presTypical, spread: 3.5 },
    humidity: { typical_value: humTypical, spread: 10.5 }
  };
}

export function generateSyntheticReading(station, tsDate = new Date(), anchorReading = null, driftOffsetC = 0) {
  const month = tsDate.getMonth() + 1;
  const hour = tsDate.getHours() + tsDate.getMinutes() / 60;
  const base = expectedStationBaseline(station, month, Math.floor(hour));

  const randNorm = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;

  const baseTemp = anchorReading?.temperature_c ?? base.temperature.typical_value;
  const basePres = anchorReading?.pressure_hpa ?? base.pressure.typical_value;
  const baseHum = anchorReading?.humidity_pct ?? base.humidity.typical_value;

  const temperature_c = Number((baseTemp + randNorm() * 0.45 + driftOffsetC).toFixed(2));
  const pressure_hpa = Number((basePres + randNorm() * 0.55).toFixed(2));
  const humidity_pct = Number(
    Math.max(8, Math.min(98, baseHum + randNorm() * 1.6)).toFixed(2)
  );

  return {
    station_id: station.id,
    ts: tsDate.toISOString(),
    temperature_c,
    pressure_hpa,
    humidity_pct,
    source: anchorReading ? 'open-meteo+sim' : 'simulator'
  };
}
