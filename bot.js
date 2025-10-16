import dotenv from "dotenv";
import axios from "axios";
import fs from "fs-extra";
import pRetry from "p-retry";
import TelegramBot from "node-telegram-bot-api";
import { scanWhales } from "./whaleWatcher.js";
import { scanSolanaTokens } from "./solanaScanner.js";
import { checkGoPlusSecurity } from "./goplusChecker.js";
import { detectPumpSignal } from "./pumpDetector.js";

dotenv.config();

const TG_TOKEN = process.env.TG_TOKEN;
const TG_CHAT_ID = process.env.TG_CHAT_ID;
const ETHERSCAN_KEY = process.env.ETHERSCAN_KEY;
const SCAN_INTERVAL_MIN = Number(process.env.SCAN_INTERVAL_MIN || 15);
const MIN_VOLUME_USD = Number(process.env.MIN_VOLUME_USD || 20000);
const COINGECKO_PAGE_SIZE = Number(process.env.COINGECKO_PAGE_SIZE || 150);
const ALERT_COOLDOWN_MIN = Number(process.env.ALERT_COOLDOWN_MIN || 30);
const CACHE_FILE = process.env.CACHE_FILE || "cache.json";

const bot = new TelegramBot(TG_TOKEN, { polling: false });
let cache = { verified: {}, alertAt: {} };
if (fs.existsSync(CACHE_FILE)) cache = fs.readJsonSync(CACHE_FILE);

function saveCache() { fs.writeJsonSync(CACHE_FILE, cache, { spaces: 2 }); }
function now() { return Math.floor(Date.now() / 1000); }
function cooldownOk(symbol) {
  const last = cache.alertAt[symbol];
  return !last || (now() - last) > (ALERT_COOLDOWN_MIN * 60);
}
function markAlert(symbol) { cache.alertAt[symbol] = now(); saveCache(); }

async function sendTG(msg) {
  await bot.sendMessage(TG_CHAT_ID, msg, { parse_mode: "Markdown", disable_web_page_preview: true });
}

async function safeGet(url, opts = {}) {
  return pRetry(() => axios.get(url, opts).then(r => r.data), { retries: 2 });
}

// --- Etherscan Universal v2 Verify ---
async function checkVerified(chainId, address) {
  const ck = `${chainId}:${address}`.toLowerCase();
  if (cache.verified[ck]) return cache.verified[ck];

  const url = `https://api.etherscan.io/v2/api?chainid=${chainId}&module=contract&action=getsourcecode&address=${address}&apikey=${ETHERSCAN_KEY}`;
  try {
    const res = await safeGet(url, { timeout: 10000 });
    const obj = res.result?.[0];
    const verified = obj?.SourceCode?.length > 0;
    const proxy = obj?.Proxy === "1" || obj?.IsProxy === "1";
    const result = { verified, proxy };
    cache.verified[ck] = result;
    saveCache();
    return result;
  } catch {
    return { verified: false, proxy: false };
  }
}

// --- Ambil Top Coin dari CoinGecko ---
async function fetchTopCoins() {
  const url = "https://api.coingecko.com/api/v3/coins/markets";
  const params = {
    vs_currency: "usd",
    order: "volume_desc",
    per_page: COINGECKO_PAGE_SIZE,
    page: 1,
    price_change_percentage: "1h,24h,7d",
  };
  const data = await safeGet(url, { params });
  return data;
}

// --- Normalisasi data token ---
function normalize(c) {
  let address = null, chain = "1"; // default Ethereum
  for (const [k, v] of Object.entries(c.platforms || {})) {
    if (v) {
      address = v;
      if (k.includes("binance")) chain = "56";
      else if (k.includes("polygon")) chain = "137";
      else if (k.includes("base")) chain = "8453";
      else if (k.includes("arbitrum")) chain = "42161";
      break;
    }
  }
  return { name: c.name, symbol: c.symbol, address, chain, price: c.current_price, vol: c.total_volume };
}

// --- Evaluasi token ---
async function evaluate(token) {
  if (!token.address) return false;
  if (token.vol < MIN_VOLUME_USD) return false;

  const verify = await checkVerified(token.chain, token.address);
  if (!verify.verified || verify.proxy) return false;

  const goplus = await checkGoPlusSecurity(token.address, token.chain);
  if (!goplus.safe) return false;

  return true;
}

// --- SCAN TOKEN ---
async function scanEvmTopCoins() {
  console.log("🔎 Scanning top EVM coins by volume...");
  let coins = [];
  try {
    coins = await fetchTopCoins();
  } catch (e) {
    console.warn(`⚠️ Gagal fetch data CoinGecko: ${e.message}`);
    return;
  }

  for (const c of coins) {
    const token = normalize(c);
    if (!cooldownOk(token.symbol)) continue;
    const valid = await evaluate(token);

    if (valid) {
      const msg = `✅ *${token.name}* (${token.symbol.toUpperCase()})\nChainID: ${token.chain}\nPrice: $${token.price}\nVol 24h: $${token.vol.toLocaleString()}\nContract: ${token.address}`;
      await sendTG(msg);
      markAlert(token.symbol);

      const pump = detectPumpSignal(c);
      if (pump.pumpAlert) await sendTG(pump.message);

      if (process.env.ENABLE_WHALE_DETECTOR === "true")
        await scanWhales(token.address, token.chain);
    }

    await new Promise(r => setTimeout(r, 1000));
  }
}

(async function main() {
  console.log("🚀 Multi-Chain Scanner Started (EVM + Solana + Whale + Pump)");
  while (true) {
    await scanEvmTopCoins();
    await scanSolanaTokens(sendTG);
    console.log(`⏳ Sleep ${SCAN_INTERVAL_MIN} min...\n`);
    await new Promise(r => setTimeout(r, SCAN_INTERVAL_MIN * 60 * 1000));
  }
})();
