# ArcGuard

**Secure stablecoin payment requests on Arc Testnet.**

ArcGuard replaces "send and hope it's right" with a review-and-accept flow: a
sender creates a payment request, USDC is escrowed on-chain immediately, and
the recipient must explicitly **accept** before the funds are released. The
sender can cancel while it's pending, and unaccepted requests expire
automatically. Built for the Circle Stablecoin Commerce Stack Challenge.

## Why escrow-on-create?

The brief describes "review, then settle." For that review to mean anything,
the money has to already be committed when the recipient sees the request —
otherwise "accepting" is just a UI checkbox and the sender could still back
out or the funds might not be there. `ArcGuardPayments.sol` escrows the USDC
into the contract the moment `createPaymentRequest` is called, and only moves
it on `acceptPayment`. Reject/cancel/expiry all refund the sender.

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS |
| Chain | Arc Testnet, Solidity 0.8.24, Hardhat, ethers.js v6 |
| Wallets | Embedded wallet via ethers.js (encrypted local keystore) — swappable for Circle Wallets |
| Backend | Next.js API routes, SQLite (`better-sqlite3`) as a fast off-chain mirror |
| Receipts | `pdf-lib` (server-generated PDF) |
| QR | `qrcode` (generation) + a small custom `arcguard:` URI scheme |

## Project structure

```
app/                Next.js routes (pages + API routes)
  page.tsx           Welcome screen — Create Wallet / Import Wallet
  dashboard/         Authenticated app: overview, send, requests, history, contacts
  api/               wallet, requests, contacts, receipt endpoints
components/          UI primitives + feature components
hooks/useWallet.tsx  Wallet session context (active wallet, signer, balance)
lib/                 chain config, contract helpers, wallet crypto, DB repo, types
contracts/           ArcGuardPayments.sol + MockUSDC.sol (local testing only)
scripts/deploy.ts    Hardhat deploy script (local mock or real Arc Testnet USDC)
test/                Hardhat/Chai test suite for the contract
db/                  SQLite schema + init script
```

## How the pieces fit together

1. **Wallet-only auth.** No email/password/JWT anywhere. `lib/wallet.ts`
   generates or imports an ethers.js wallet in the browser, encrypts the
   private key with the user's local passphrase (standard Ethereum JSON
   keystore via `wallet.encrypt`), and stores only the ciphertext in
   `localStorage`. The plaintext key exists only in memory, only after the
   user unlocks it for a transaction, and is never sent to the server.
2. **On-chain source of truth.** All payment state (pending/accepted/
   rejected/cancelled/expired, amounts, timestamps) lives in
   `ArcGuardPayments.sol` on Arc Testnet. The frontend calls the contract
   directly through ethers.js with the unlocked signer.
3. **SQLite as a read-optimized mirror.** After a transaction confirms, the
   client posts the on-chain id + tx hash to a Next.js API route, which
   mirrors it into SQLite. This is what makes search/filter/pagination and
   dashboard stats instant instead of re-scanning chain events on every page
   load — it never invents state the chain hasn't confirmed.
4. **Receipts** are generated server-side from that mirror once a request's
   status is `accepted`, and link back to the Arc Testnet explorer for the
   settlement transaction.

## Quickstart

```bash
npm install
cp .env.example .env.local
# fill in ARC_TESTNET_RPC_URL, USDC_TOKEN_ADDRESS, DEPLOYER_PRIVATE_KEY (see DEPLOYMENT.md)

npm run db:init          # create the local SQLite database
npm run compile          # compile ArcGuardPayments.sol
npm run test:contract    # run the Hardhat test suite

npm run deploy:arc       # deploy to Arc Testnet, prints the addresses to add to .env.local
npm run dev               # start the app at http://localhost:3000
```

See **DEPLOYMENT.md** for the full deployment walkthrough and
**ARCHITECTURE.md** for a diagram of the request lifecycle.

## Demo flow (under 5 minutes)

1. Create Wallet A, note its address.
2. In a second browser/profile, import or create Wallet B.
3. From Wallet A, go to **Send**, enter Wallet B's address, `25` USDC, an
   optional note, and an expiry — submit.
4. From Wallet B, go to **Requests**, review the incoming request, **Accept**.
5. The transaction hash appears immediately; open it on the Arc Testnet
   explorer.
6. From **History**, download the PDF receipt for the completed payment.
7. Confirm both wallets' balances updated and the transaction shows in both
   histories.

## What's real vs. what needs your credentials

Everything in this repo is real, working code — no mocked blockchain calls,
no hardcoded transaction hashes, no fake balances. What it still needs from
you before it can talk to the live network:

- An Arc Testnet RPC URL and chain ID (`.env.local`)
- A funded deployer key to deploy the contract (testnet funds only)
- Circle's official USDC contract address on Arc Testnet, to deploy against
- If you want Circle Wallets instead of the built-in embedded wallet: a
  Circle API key + entity secret (`lib/wallet.ts` documents exactly where to
  swap the implementation)

## Testing

```bash
npm run test:contract   # Hardhat/Chai: full request lifecycle, access control, expiry
```

## Security notes

- The contract uses OpenZeppelin's `ReentrancyGuard` and `SafeERC20`, custom
  errors for cheap reverts, and checks-effects-interactions ordering.
- Private keys are encrypted at rest client-side and never transmitted.
- This is a **testnet** MVP: before any production use, get an independent
  audit of `ArcGuardPayments.sol`, add a pausability/upgrade story if needed,
  and review the local-storage key management model against your threat
  model (a dedicated hardware/Circle-managed wallet is recommended for real
  funds).
