"use client";

import { ethers, type Signer, type Provider } from "ethers";
import ArcGuardAbi from "./abi/ArcGuardPayments.json";
import Erc20Abi from "./abi/ERC20.json";
import { CONTRACT_ADDRESS, USDC_ADDRESS, USDC_DECIMALS } from "./chain";
import { getProvider } from "./wallet";

export function assertConfigured() {
  if (!CONTRACT_ADDRESS || !USDC_ADDRESS) {
    throw new Error(
      "Contract not configured. Deploy ArcGuardPayments (npm run deploy:arc) and set " +
        "NEXT_PUBLIC_CONTRACT_ADDRESS / NEXT_PUBLIC_USDC_ADDRESS in .env.local."
    );
  }
}

export function getPaymentsContract(signerOrProvider: Signer | Provider) {
  assertConfigured();
  return new ethers.Contract(CONTRACT_ADDRESS, ArcGuardAbi, signerOrProvider);
}

export function getUsdcContract(signerOrProvider: Signer | Provider) {
  assertConfigured();
  return new ethers.Contract(USDC_ADDRESS, Erc20Abi, signerOrProvider);
}

export function toBaseUnits(amountDecimal: string): bigint {
  return ethers.parseUnits(amountDecimal, USDC_DECIMALS);
}

export function fromBaseUnits(amountBase: bigint): string {
  return ethers.formatUnits(amountBase, USDC_DECIMALS);
}

export async function getUsdcBalance(address: string): Promise<string> {
  const provider = getProvider();
  const usdc = getUsdcContract(provider);
  const balance: bigint = await usdc.balanceOf(address);
  return fromBaseUnits(balance);
}

/** Ensure the payments contract is approved to pull at least `amountDecimal` USDC. */
export async function ensureAllowance(signer: Signer, ownerAddress: string, amountDecimal: string) {
  const usdc = getUsdcContract(signer);
  const needed = toBaseUnits(amountDecimal);
  const current: bigint = await usdc.allowance(ownerAddress, CONTRACT_ADDRESS);
  if (current < needed) {
    const tx = await usdc.approve(CONTRACT_ADDRESS, ethers.MaxUint256);
    await tx.wait();
  }
}

export const STATUS_LABELS = ["pending", "accepted", "rejected", "cancelled", "expired"] as const;

/**
 * Instant Transfer: a plain ERC-20 `transfer` straight to the recipient —
 * no escrow, no accept step. Settles the moment the transaction is mined.
 */
export async function sendInstantTransfer(signer: Signer, recipient: string, amountDecimal: string) {
  const usdc = getUsdcContract(signer);
  const tx = await usdc.transfer(recipient, toBaseUnits(amountDecimal));
  const receipt = await tx.wait();
  return { tx, receipt };
}

/** Gas actually spent on a mined transaction, in the native gas token (ARC), as a decimal string. */
export function gasFeeFromReceipt(receipt: { gasUsed: bigint; gasPrice?: bigint; effectiveGasPrice?: bigint }) {
  const price = receipt.effectiveGasPrice ?? receipt.gasPrice ?? 0n;
  const wei = receipt.gasUsed * price;
  return ethers.formatEther(wei);
}
