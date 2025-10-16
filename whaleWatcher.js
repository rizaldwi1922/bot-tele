import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

const ETHERSCAN_KEY = process.env.ETHERSCAN_KEY;
const TG_TOKEN = process.env.TG_TOKEN;
const TG_CHAT_ID = process.env.TG_CHAT_ID;

export async function scanWhales(address, chainId = "1") {
  const url = `https://api.etherscan.io/v2/api?chainid=${chainId}&module=account&action=tokentx&contractaddress=${address}&sort=desc&apikey=${ETHERSCAN_KEY}`;
  try {
    const res = await axios.get(url, { timeout: 10000 });
    const txs = res.data.result?.slice(0, 10) || [];
    for (const tx of txs) {
      const value = Number(tx.value) / 1e18;
      if (value > 100000) {
        const msg = `🐋 *Whale Alert*\nToken: ${tx.tokenSymbol}\nValue: ${value.toLocaleString()} ${tx.tokenSymbol}\nTx: [View](https://${chainId == "56" ? "bscscan.com" : "etherscan.io"}/tx/${tx.hash})`;
        await axios.post(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
          chat_id: TG_CHAT_ID,
          text: msg,
          parse_mode: "Markdown",
        });
      }
    }
  } catch (e) {
    console.warn("Whale scan error:", e.message);
  }
}
