// goplusChecker.js
import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

const GOPLUS_KEY = process.env.GOPLUS_API_KEY || null;

export async function checkGoPlusSecurity(address, chainId = "1") {
  try {
    const url = `https://api.gopluslabs.io/api/v1/token_security/${chainId}?contract_addresses=${address}`;
    const headers = GOPLUS_KEY ? { "API-KEY": GOPLUS_KEY } : {};
    const res = await axios.get(url, { headers, timeout: 10000 });
    const data = res.data.result?.[address.toLowerCase()];
    if (!data) return { safe: false, reason: "No data" };

    // Evaluasi risiko
    const honeypot = data.is_honeypot === "1";
    const canDisableTrading = data.can_take_back_ownership === "1";
    const proxy = data.is_proxy === "1";
    const tradingDisabled = data.is_in_dex === "0";
    const ownerRenounced = data.owner_address === "0x0000000000000000000000000000000000000000";

    const safe = !honeypot && !proxy && !canDisableTrading && tradingDisabled === false;

    return {
      safe,
      ownerRenounced,
      honeypot,
      proxy,
      canDisableTrading,
      tradingDisabled,
    };
  } catch (e) {
    console.warn("GoPlus error:", e.message);
    return { safe: false, reason: "API error" };
  }
}
