/**
 * Arc Testnet network configuration.
 *
 * These values default to placeholders — copy the real values from Arc's
 * official docs into your .env.local before deploying / running against
 * the live testnet. The app reads them from environment variables so
 * nothing chain-specific is hardcoded in application code.
 */
export const ARC_TESTNET = {
  chainId: Number(process.env.NEXT_PUBLIC_ARC_TESTNET_CHAIN_ID || 5115),
  chainIdHex: `0x${Number(process.env.NEXT_PUBLIC_ARC_TESTNET_CHAIN_ID || 5115).toString(16)}`,
  name: "Arc Testnet",
  rpcUrl: process.env.NEXT_PUBLIC_ARC_TESTNET_RPC_URL || "https://rpc-testnet.arc.network",
  explorerUrl: process.env.NEXT_PUBLIC_ARC_EXPLORER_URL || "https://explorer-testnet.arc.network",
  nativeCurrency: {
    name: "Arc Testnet Gas Token",
    symbol: "ARC",
    decimals: 18,
  },
};

export const USDC_ADDRESS = process.env.NEXT_PUBLIC_USDC_ADDRESS || "";
export const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "";
export const USDC_DECIMALS = 6;

export function explorerTxUrl(hash: string) {
  return `${ARC_TESTNET.explorerUrl}/tx/${hash}`;
}

export function explorerAddressUrl(address: string) {
  return `${ARC_TESTNET.explorerUrl}/address/${address}`;
}

export function shortAddress(address: string, chars = 4) {
  if (!address) return "";
  return `${address.slice(0, 2 + chars)}…${address.slice(-chars)}`;
}
