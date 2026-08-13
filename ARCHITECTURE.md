# Architecture

## System overview

```mermaid
flowchart LR
    subgraph Browser["Browser (embedded wallet)"]
        UI[Next.js UI]
        WalletJS["lib/wallet.ts\nencrypted keystore\n(ethers.js signer)"]
    end

    subgraph Server["Next.js server"]
        API["API routes\n/api/wallet /api/requests\n/api/contacts /api/receipt"]
        DB[(SQLite mirror)]
    end

    subgraph Chain["Arc Testnet"]
        Contract["ArcGuardPayments.sol"]
        USDC["USDC token contract"]
    end

    UI -->|sign & send tx| WalletJS
    WalletJS -->|createPaymentRequest / accept / reject / cancel| Contract
    Contract -->|escrow / release / refund| USDC
    UI -->|confirmed tx hash + id| API
    API --> DB
    UI -->|list / search / stats| API
    API -->|reads| DB
    UI -->|read-only balance / request lookups| Contract
```

## Payment request lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: createPaymentRequest()\n(USDC escrowed)
    Pending --> Accepted: acceptPayment()\n(USDC -> recipient)
    Pending --> Rejected: rejectPayment()\n(USDC -> sender)
    Pending --> Cancelled: cancelPayment()\n(USDC -> sender)
    Pending --> Expired: expiry passes\n+ expireRequest()\n(USDC -> sender)
    Accepted --> [*]
    Rejected --> [*]
    Cancelled --> [*]
    Expired --> [*]
```

## Why the DB isn't the source of truth

Balances, request status, and settlement are only ever read from the chain
(directly, or via events emitted by `ArcGuardPayments.sol`). SQLite exists
purely as a write-behind cache: the client only writes to it *after* a
transaction is mined, and only to make list/search/pagination/dashboard
stats fast. If the mirror and chain ever disagree, the chain wins — the UI's
balance display and `getPaymentRequest` calls always hit Arc Testnet
directly, not the DB.

## Request flow, end to end

1. **Sender** fills out the Send form. The UI calls `ensureAllowance` (ERC-20
   `approve`, once) then `createPaymentRequest(recipient, amount, note,
   expiresInSeconds)`.
2. The contract pulls `amount` USDC from the sender into escrow and emits
   `PaymentRequestCreated`.
3. The client parses the receipt logs for the emitted `id`, then POSTs it to
   `/api/requests` to mirror it into SQLite.
4. **Recipient** opens **Requests**, sees the pending item (read from the
   mirror for speed), and calls `acceptPayment(id)` or `rejectPayment(id)`
   directly against the contract with their own signer.
5. On accept, the contract transfers escrowed USDC to the recipient and
   emits `PaymentAccepted` + `PaymentCompleted`. The client posts the
   resolution + tx hash to `/api/requests/[id]/resolve`.
6. **History** and the **dashboard** read from the mirror; a completed
   request can generate a **PDF receipt** (`/api/receipt/[id]`) with the
   settlement tx hash and an Arc Testnet explorer link.
7. Unaccepted requests simply become **Expired** once their deadline passes
   — anyone (recipient, sender, or a background job) can call
   `expireRequest(id)` to refund the sender on-chain; the UI also treats a
   request whose `expiresAt` has passed as expired even before that call
   lands, since acceptance itself is blocked chain-side past the deadline.
