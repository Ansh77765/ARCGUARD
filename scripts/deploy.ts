import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/**
 * Deploys ArcGuardPayments.
 *
 * On arcTestnet: expects USDC_TOKEN_ADDRESS in the environment, pointing at
 * Circle's official USDC contract on Arc Testnet. This script deliberately
 * refuses to deploy a mock token on a real network.
 *
 * On the local "hardhat" network: deploys a MockUSDC for convenience so the
 * full flow can be exercised without any external dependency.
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Deploying from: ${deployer.address}`);
  console.log(`Network: ${network.name}`);

  let usdcAddress = process.env.USDC_TOKEN_ADDRESS;

  if (network.name === "hardhat" || network.name === "localhost") {
    if (!usdcAddress) {
      const MockUSDC = await ethers.getContractFactory("MockUSDC");
      const mock = await MockUSDC.deploy();
      await mock.waitForDeployment();
      usdcAddress = await mock.getAddress();
      console.log(`Deployed MockUSDC at: ${usdcAddress}`);
    }
  } else if (!usdcAddress) {
    throw new Error(
      "USDC_TOKEN_ADDRESS is required for non-local networks. Set it to Circle's " +
        "official USDC contract address on Arc Testnet (see README)."
    );
  }

  const ArcGuardPayments = await ethers.getContractFactory("ArcGuardPayments");
  const contract = await ArcGuardPayments.deploy(usdcAddress);
  await contract.waitForDeployment();
  const contractAddress = await contract.getAddress();

  console.log(`ArcGuardPayments deployed at: ${contractAddress}`);

  const deploymentInfo = {
    network: network.name,
    contractAddress,
    usdcAddress,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
  };

  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, `${network.name}.json`),
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log(`Wrote deployments/${network.name}.json`);
  console.log("\nAdd these to your .env.local:");
  console.log(`NEXT_PUBLIC_CONTRACT_ADDRESS=${contractAddress}`);
  console.log(`NEXT_PUBLIC_USDC_ADDRESS=${usdcAddress}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
