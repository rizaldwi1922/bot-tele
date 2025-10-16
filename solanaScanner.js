import axios from "axios";

export async function scanSolanaTokens(sendTG) {
  try {
    const res = await axios.get("https://public-api.birdeye.so/defi/trending?offset=0&limit=15", {
      headers: { "x-chain": "solana" },
    });
    const tokens = res.data.data || [];
    for (const t of tokens) {
      if (t.liquidity < 10000 || t.volume24h < 20000) continue;
      const msg = `🪙 *Solana Token Detected*\nName: ${t.name} (${t.symbol})\nPrice: $${t.priceUsd}\nVol 24h: $${t.volume24h.toLocaleString()}\nLiquidity: $${t.liquidity.toLocaleString()}\n[View on Birdeye](https://birdeye.so/token/${t.address}?chain=solana)`;
      await sendTG(msg);
      await new Promise(r => setTimeout(r, 1000));
    }
  } catch (e) {
    console.warn("Solana scan error:", e.message);
  }
}
