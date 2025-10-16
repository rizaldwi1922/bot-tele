// pumpDetector.js
export function detectPumpSignal(c) {
  const volNow = c.total_volume;
  const priceNow = c.current_price;
  const price1h = priceNow / (1 + (c.price_change_percentage_1h_in_currency || 0) / 100);

  const priceChange = ((priceNow - price1h) / price1h) * 100;
  const volChange = (c.price_change_percentage_24h_in_currency > 0 && priceChange > 10);

  if (priceChange > 10 && volNow > 1000000) {
    return {
      pumpAlert: true,
      message: `🚀 *Pump Signal Detected!*\nToken: ${c.name} (${c.symbol.toUpperCase()})\nPrice Change (1h): +${priceChange.toFixed(2)}%\nVolume: $${volNow.toLocaleString()}\nPossible strong uptrend 📈`
    };
  }
  return { pumpAlert: false };
}
