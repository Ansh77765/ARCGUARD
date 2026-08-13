import "@nomicfoundation/hardhat-toolbox";
import { HardhatUserConfig } from "hardhat/config";
import * as dotenv from "dotenv";

dotenv.config();

const DEPLOYER_PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY || "";
const ARC_TESTNET_RPC_URL =
  process.env.ARC_TESTNET_RPC_URL || "https://rpc-testnet.arc.network";
const ARC_TESTNET_CHAIN_ID = Number(process.env.ARC_TESTNET_CHAIN_ID || "5115");

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: {},
    arcTestnet: {
      url: ARC_TESTNET_RPC_URL,
      chainId: ARC_TESTNET_CHAIN_ID,
      accounts: DEPLOYER_PRIVATE_KEY ? [DEPLOYER_PRIVATE_KEY] : [],
    },
  },
  // Point at Arc's own explorer for `hardhat verify`, if/when it exposes an
  // Etherscan-compatible API. Fill in ARC_EXPLORER_API_URL when available.
  etherscan: {
    apiKey: {
      arcTestnet: process.env.ARC_EXPLORER_API_KEY || "not-needed",
    },
    customChains: [
      {
        network: "arcTestnet",
        chainId: ARC_TESTNET_CHAIN_ID,
        urls: {
          apiURL: process.env.ARC_EXPLORER_API_URL || "https://explorer-testnet.arc.network/api",
          browserURL: process.env.ARC_EXPLORER_URL || "https://explorer-testnet.arc.network",
        },
      },
    ],
  },
};

export default config;
