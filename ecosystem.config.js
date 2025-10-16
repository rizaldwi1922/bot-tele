module.exports = {
  apps: [
    {
      name: "crypto-bot",                 // Nama proses di PM2
      script: "./bot.js",                 // File utama bot
      interpreter: "node",                // Jalankan dengan Node.js
      watch: false,                       // Tidak perlu auto-reload
      autorestart: true,                  // Restart jika crash
      max_restarts: 5,                    // Batas restart
      restart_delay: 5000,                // Delay 5 detik antar restart
      env: {
        NODE_ENV: "production",
        TG_TOKEN: process.env.TG_TOKEN,
        TG_CHAT_ID: process.env.TG_CHAT_ID,
        ETHERSCAN_KEY: process.env.ETHERSCAN_KEY,
        GOPLUS_API_KEY: process.env.GOPLUS_API_KEY,
        SCAN_INTERVAL_MIN: process.env.SCAN_INTERVAL_MIN || 10,
        MIN_VOLUME_USD: process.env.MIN_VOLUME_USD || 20000,
        COINGECKO_PAGE_SIZE: process.env.COINGECKO_PAGE_SIZE || 150,
        ALERT_COOLDOWN_MIN: process.env.ALERT_COOLDOWN_MIN || 30,
        ENABLE_WHALE_DETECTOR: process.env.ENABLE_WHALE_DETECTOR || "true",
        WHALE_THRESHOLD_USD: process.env.WHALE_THRESHOLD_USD || 50000,
        CACHE_FILE: process.env.CACHE_FILE || "cache.json",
      },
      out_file: "./logs/out.log",          // Log output
      error_file: "./logs/error.log",      // Log error
      log_date_format: "YYYY-MM-DD HH:mm:ss",
    },
  ],
};
