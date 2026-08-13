"use client";

import { ethers } from "ethers";
import { ARC_TESTNET } from "./chain";

/**
 * Embedded wallet layer.
 *
 * ArcGuard's "wallet-only auth" needs an embedded wallet so users never see
 * seed phrases or browser-extension prompts. This file implements that with
 * plain ethers.js: a keypair is generated (or imported) in the browser,
 * password-encrypted with the standard Ethereum JSON keystore format
 * (ethers.Wallet.encrypt), and the ciphertext is the only thing persisted
 * (in localStorage, keyed by address). The plaintext key never leaves memory
 * unencrypted and is never sent to the server.
 *
 * WALLET_PROVIDER=circle: if you have Circle Wallets (Developer- or
 * User-Controlled) access, swap the body of createWallet/importWallet/
 * getSigner below for calls to Circle's Wallets SDK/API — the rest of the
 * app only depends on the ArcWallet shape and getSigner(), so nothing else
 * needs to change.
 */

const STORAGE_KEY = "arcguard.wallets"; // { [address]: { keystore, label } }
const ACTIVE_KEY = "arcguard.activeWallet";

export interface ArcWallet {
  address: string;
  label?: string;
}

interface StoredWallet {
  keystore: string; // JSON-encoded encrypted keystore
  label?: string;
}

function readStore(): Record<string, StoredWallet> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, StoredWallet>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function getProvider() {
  return new ethers.JsonRpcProvider(ARC_TESTNET.rpcUrl, {
    chainId: ARC_TESTNET.chainId,
    name: ARC_TESTNET.name,
  });
}

/** Create a brand-new embedded wallet, encrypted at rest with `passphrase`. */
export async function createWallet(passphrase: string, label?: string): Promise<ArcWallet> {
  const wallet = ethers.Wallet.createRandom();
  const keystore = await wallet.encrypt(passphrase);

  const store = readStore();
  store[wallet.address] = { keystore, label };
  writeStore(store);
  setActiveWallet(wallet.address);

  return { address: wallet.address, label };
}

/** Import an existing wallet from a private key or 12/24-word mnemonic. */
export async function importWallet(
  secret: string,
  passphrase: string,
  label?: string
): Promise<ArcWallet> {
  const trimmed = secret.trim();
  const wallet = trimmed.includes(" ")
    ? ethers.Wallet.fromPhrase(trimmed)
    : new ethers.Wallet(trimmed);

  const keystore = await wallet.encrypt(passphrase);
  const store = readStore();
  store[wallet.address] = { keystore, label };
  writeStore(store);
  setActiveWallet(wallet.address);

  return { address: wallet.address, label };
}

export function listWallets(): ArcWallet[] {
  const store = readStore();
  return Object.entries(store).map(([address, w]) => ({ address, label: w.label }));
}

export function setActiveWallet(address: string) {
  localStorage.setItem(ACTIVE_KEY, address);
}

export function getActiveWalletAddress(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACTIVE_KEY);
}

export function forgetWallet(address: string) {
  const store = readStore();
  delete store[address];
  writeStore(store);
  if (getActiveWalletAddress() === address) {
    localStorage.removeItem(ACTIVE_KEY);
  }
}

/** Decrypt the active (or given) wallet and return a signer connected to Arc Testnet. */
export async function getSigner(address: string, passphrase: string) {
  const store = readStore();
  const entry = store[address];
  if (!entry) throw new Error("Wallet not found on this device");

  const decrypted = await ethers.Wallet.fromEncryptedJson(entry.keystore, passphrase);
  const provider = getProvider();
  return new ethers.Wallet(decrypted.privateKey, provider);
}

export function isValidAddress(address: string) {
  return ethers.isAddress(address);
}
