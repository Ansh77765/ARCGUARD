"use client";

import * as React from "react";
import {
  ArcWallet,
  getActiveWalletAddress,
  getSigner,
  listWallets,
} from "@/lib/wallet";
import { getUsdcBalance } from "@/lib/contract";
import { ethers, Wallet } from "ethers";

interface WalletContextValue {
  wallet: ArcWallet | null;
  balance: string | null;
  refreshBalance: () => Promise<void>;
  /** In-memory signer, only present after the user unlocks with their passphrase this session. */
  signer: Wallet | null;
  unlock: (passphrase: string) => Promise<void>;
  isUnlocked: boolean;
  setActive: (address: string) => void;
  loading: boolean;
}

const WalletContext = React.createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [wallet, setWallet] = React.useState<ArcWallet | null>(null);
  const [balance, setBalance] = React.useState<string | null>(null);
  const [signer, setSigner] = React.useState<Wallet | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const address = getActiveWalletAddress();
    if (address) {
      const all = listWallets();
      const found = all.find((w) => w.address.toLowerCase() === address.toLowerCase());
      setWallet(found ?? { address });
    }
    setLoading(false);
  }, []);

  const refreshBalance = React.useCallback(async () => {
    if (!wallet) return;
    try {
      const bal = await getUsdcBalance(wallet.address);
      setBalance(bal);
    } catch {
      setBalance(null);
    }
  }, [wallet]);

  React.useEffect(() => {
    if (wallet) refreshBalance();
  }, [wallet, refreshBalance]);

  const unlock = React.useCallback(
    async (passphrase: string) => {
      if (!wallet) throw new Error("No active wallet");
      const s = (await getSigner(wallet.address, passphrase)) as unknown as Wallet;
      setSigner(s);
    },
    [wallet]
  );

  const setActive = React.useCallback((address: string) => {
    const all = listWallets();
    const found = all.find((w) => w.address.toLowerCase() === address.toLowerCase());
    setWallet(found ?? { address });
    setSigner(null);
  }, []);

  const value: WalletContextValue = {
    wallet,
    balance,
    refreshBalance,
    signer,
    unlock,
    isUnlocked: !!signer,
    setActive,
    loading,
  };

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = React.useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within WalletProvider");
  return ctx;
}

export { ethers };
