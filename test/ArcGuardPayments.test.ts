import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import type { ArcGuardPayments, MockUSDC } from "../typechain-types";
import type { SignerWithAddress } from "@nomicfoundation/hardhat-toolbox/network-helpers";

describe("ArcGuardPayments", () => {
  let usdc: MockUSDC;
  let payments: ArcGuardPayments;
  let sender: SignerWithAddress;
  let recipient: SignerWithAddress;
  let stranger: SignerWithAddress;

  const AMOUNT = 25_000_000n; // 25 USDC at 6 decimals
  const ONE_HOUR = 3600;

  beforeEach(async () => {
    [sender, recipient, stranger] = await ethers.getSigners();

    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    usdc = await MockUSDC.deploy();
    await usdc.waitForDeployment();

    const ArcGuardPayments = await ethers.getContractFactory("ArcGuardPayments");
    payments = await ArcGuardPayments.deploy(await usdc.getAddress());
    await payments.waitForDeployment();

    await usdc.transfer(sender.address, 1_000_000_000n);
    await usdc.connect(sender).approve(await payments.getAddress(), ethers.MaxUint256);
  });

  it("escrows funds when a request is created", async () => {
    const before = await usdc.balanceOf(sender.address);
    await payments
      .connect(sender)
      .createPaymentRequest(recipient.address, AMOUNT, "lunch", ONE_HOUR);
    const after = await usdc.balanceOf(sender.address);

    expect(before - after).to.equal(AMOUNT);
    expect(await usdc.balanceOf(await payments.getAddress())).to.equal(AMOUNT);
  });

  it("releases funds to the recipient on accept", async () => {
    await payments
      .connect(sender)
      .createPaymentRequest(recipient.address, AMOUNT, "lunch", ONE_HOUR);

    await expect(payments.connect(recipient).acceptPayment(1))
      .to.emit(payments, "PaymentAccepted")
      .withArgs(1, recipient.address, AMOUNT)
      .and.to.emit(payments, "PaymentCompleted");

    expect(await usdc.balanceOf(recipient.address)).to.equal(AMOUNT);
  });

  it("refunds the sender on reject", async () => {
    await payments
      .connect(sender)
      .createPaymentRequest(recipient.address, AMOUNT, "lunch", ONE_HOUR);
    const before = await usdc.balanceOf(sender.address);

    await payments.connect(recipient).rejectPayment(1);

    expect(await usdc.balanceOf(sender.address)).to.equal(before + AMOUNT);
  });

  it("refunds the sender on cancel, and only the sender may cancel", async () => {
    await payments
      .connect(sender)
      .createPaymentRequest(recipient.address, AMOUNT, "lunch", ONE_HOUR);

    await expect(payments.connect(stranger).cancelPayment(1)).to.be.revertedWithCustomError(
      payments,
      "NotSender"
    );

    const before = await usdc.balanceOf(sender.address);
    await payments.connect(sender).cancelPayment(1);
    expect(await usdc.balanceOf(sender.address)).to.equal(before + AMOUNT);
  });

  it("blocks acceptance after expiry and allows anyone to trigger expiry refund", async () => {
    await payments.connect(sender).createPaymentRequest(recipient.address, AMOUNT, "late", 60);

    await time.increase(61);

    await expect(payments.connect(recipient).acceptPayment(1)).to.be.revertedWithCustomError(
      payments,
      "RequestHasExpired"
    );

    const before = await usdc.balanceOf(sender.address);
    await payments.connect(stranger).expireRequest(1);
    expect(await usdc.balanceOf(sender.address)).to.equal(before + AMOUNT);
  });

  it("only the intended recipient may accept or reject", async () => {
    await payments
      .connect(sender)
      .createPaymentRequest(recipient.address, AMOUNT, "lunch", ONE_HOUR);

    await expect(payments.connect(stranger).acceptPayment(1)).to.be.revertedWithCustomError(
      payments,
      "NotRecipient"
    );
    await expect(payments.connect(stranger).rejectPayment(1)).to.be.revertedWithCustomError(
      payments,
      "NotRecipient"
    );
  });

  it("rejects a zero amount or self-payment", async () => {
    await expect(
      payments.connect(sender).createPaymentRequest(recipient.address, 0, "", ONE_HOUR)
    ).to.be.revertedWithCustomError(payments, "InvalidAmount");

    await expect(
      payments.connect(sender).createPaymentRequest(sender.address, AMOUNT, "", ONE_HOUR)
    ).to.be.revertedWithCustomError(payments, "InvalidRecipient");
  });
});
