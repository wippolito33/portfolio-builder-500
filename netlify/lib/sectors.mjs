// The two largest S&P 500 stocks in each sector, by market cap.
// Tiingo's free plan has no market-cap data, so this list is maintained by
// hand. Review it once or twice a year.
export const SECTORS = {
  "Information Technology": [["NVDA", "NVIDIA"], ["MSFT", "Microsoft"]],
  "Communication Services": [["GOOGL", "Alphabet (Class A)"], ["META", "Meta Platforms"]],
  "Consumer Discretionary": [["AMZN", "Amazon"], ["TSLA", "Tesla"]],
  "Financials": [["BRK-B", "Berkshire Hathaway (Class B)"], ["JPM", "JPMorgan Chase"]],
  "Health Care": [["LLY", "Eli Lilly"], ["JNJ", "Johnson & Johnson"]],
  "Consumer Staples": [["WMT", "Walmart"], ["COST", "Costco"]],
  "Energy": [["XOM", "Exxon Mobil"], ["CVX", "Chevron"]],
  "Industrials": [["SPCX", "SpaceX"], ["CAT", "Caterpillar"]],
  "Materials": [["LIN", "Linde"], ["SHW", "Sherwin-Williams"]],
  "Utilities": [["NEE", "NextEra Energy"], ["CEG", "Constellation Energy"]],
  "Real Estate": [["WELL", "Welltower"], ["PLD", "Prologis"]],
};

// Manual exceptions: held even though they break the rules above. They are
// never dropped by the bottom-two cut, and if they listed after the backtest
// starts, their equal share sits in cash until their first month of trading.
// Remove a stock from here once it's in the S&P 500 (or drop it from SECTORS).
export const EXCEPTIONS = {
  // Replaced GE in Industrials, Dec 2026. Listed on Nasdaq Jun 2026; not in the
  // S&P 500 yet (12-month seasoning rule, earliest mid-2027).
  SPCX: "Not in the S&P 500 yet; held as a manual exception (listed on Nasdaq Jun 2026)",
};

export const SECTOR_SYMBOLS = Object.values(SECTORS).flat().map(([s]) => s);
