# Deployment Guide

This walks through taking ArcGuard from a fresh clone to a working demo
against the live Arc Testnet.

## 1. Prerequisites

- Node.js 18+
- A wallet with Arc Testnet gas funds (for the account you'll deploy from)
- Arc Testnet's RPC URL, chain ID, and USDC contract address (from Arc's /
  Circle's official docs for the challenge — these change as the testnet
  evolves, so pull the current values rather than reusing old ones)

## 2. Install & configure

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

```bash
ARC_TESTNET_RPC_URL=<Arc Testnet RPC endpoint>
NEXT_PUBLIC_ARC_TESTNET_RPC_URL=<same value>
ARC_TESTNET_CHAIN_ID=<Arc Testnet chain id>
NEXT_PUBLIC_ARC_TESTNET_CHAIN_ID=<same value>
NEXT_PUBLIC_ARC_EXPLORER_URL=<Arc Testnet explorer base URL>

DEPLOYER_PRIVATE_KEY=<a funded testnet-only private key>
USDC_TOKEN_ADDRESS=<Circle's USDC contract address on Arc Testnet>
NEXT_PUBLIC_USDC_ADDRESS=<same value>

WALLET_ENCRYPTION_KEY=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
```

Never commit `.env.local`, and never use a key that holds real funds —
`DEPLOYER_PRIVATE_KEY` is a testnet deployment key only.

## 3. Initialize the database

```bash
npm run db:init
```

Creates `db/arcguard.sqlite3` from `db/schema.sql`.

## 4. Compile & test the contract

```bash
npm run compile
npm run test:contract
```

The test suite runs entirely against a local Hardhat network with
`MockUSDC.sol`, so it needs no external RPC access.

## 5. Deploy to Arc Testnet

```bash
npm run deploy:arc
```

`scripts/deploy.ts`:
- refuses to run without `USDC_TOKEN_ADDRESS` set for any non-local network
  (it will not silently deploy a mock token to a real chain),
- deploys `ArcGuardPayments` pointed at that USDC address,
- writes `deployments/arcTestnet.json`,
- prints the values to copy into `.env.local`:

```bash
NEXT_PUBLIC_CONTRACT_ADDRESS=<printed address>
NEXT_PUBLIC_USDC_ADDRESS=<printed address>
```

Add those two lines to `.env.local` and restart the dev server.

## 6. (Optional) Verify on Arc's explorer

If Arc Testnet's explorer exposes an Etherscan-compatible verification API,
set `ARC_EXPLORER_API_URL` / `ARC_EXPLORER_API_KEY` in `.env.local` and run:

```bash
npx hardhat verify --network arcTestnet <contractAddress> <usdcAddress>
```

## 7. Run the app

```bash
npm run dev
```

Open `http://localhost:3000`. Create two wallets (e.g. in separate browser
profiles or private windows) to play both sides of a payment request.

## 8. Fund test wallets

Each wallet needs:
- A small amount of Arc Testnet's native gas token, from Arc's faucet
- Some testnet USDC, from Circle's testnet faucet (or `MockUSDC.faucet()` if
  you're demoing purely against a local Hardhat node instead of live Arc
  Testnet)

## Production checklist (post-hackathon)

- [ ] Independent security review of `ArcGuardPayments.sol`
- [ ] Swap the embedded ethers.js wallet for Circle Wallets (Developer- or
      User-Controlled) for institutional-grade key management
- [ ] Move `WALLET_ENCRYPTION_KEY`/secrets into a proper secrets manager
- [ ] Replace SQLite with PostgreSQL for concurrent multi-instance deploys
- [ ] Add monitoring on contract events (`PaymentRequestCreated`,
      `PaymentCompleted`, etc.) instead of relying solely on client-reported
      mirrors, so the DB self-heals if a client-side sync call is missed
- [ ] Point `USDC_TOKEN_ADDRESS` and RPC config at Arc mainnet
