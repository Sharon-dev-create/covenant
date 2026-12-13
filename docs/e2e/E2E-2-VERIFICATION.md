# E2E-2 verification

## Baseline and scope

Branch `main`, HEAD `6007a61e858622bcaf9a757099a855469b769943`. The working tree already held the accepted E2E-1 changes, including its untracked implementation and verification files. Those changes remain in the working tree. No branch or worktree was created. The baseline frontend suite passed 27 tests.

The E2E-2 roadmap called for explicit authorization for each additional operation. This milestone covers approve, deposit, the lender's own standing commitment and withdrawal of free liquidity. The fixture uses the designated Anvil lender, distinct from the borrower used by the default E2E-1 fixture. It mints 10 cMOCK to the lender during setup. Only the lender operations execute through the browser.

## Contract semantics

- `DemoToken.approve(address,uint256)` sets the sender's allowance for the spender and emits `Approval(address,address,uint256)`. The browser policy allows 1 through 10,000,000 base units. The token has six decimals and otherwise accepts any allowance, including the infinite-allowance sentinel. `transferFrom` decrements finite allowances.
- `CreditLiquidityVault.deposit(uint256)` inherits exact-transfer custody. It increments the sender's free balance and total free liquidity by the amount taken from the sender. It emits `LiquidityDeposited(address,uint256)`. Zero raises `InvalidAmount`. A failed token transfer surfaces as `TransferFailed`. An inexact transfer raises `InexactTransfer`. Reverts roll back token and accounting changes.
- `setCommitment(bytes32,uint256)` updates `commitments[msg.sender][id]` and emits `CommitmentSet(address,bytes32,uint256)`. Zero revokes unused consent. A zero ID raises `InvalidIdentifier`. Any existing reservation record for that ID, including Returned or Consumed, raises `InvalidState`. Different lenders have separate entries. The setter imposes no cash coverage, registration or numeric cap beyond uint256. The browser pins one documented unregistered fixture ID, 32 bytes each equal to `e2`.
- A commitment leaves free and reserved balances unchanged. Only the manager can reserve. The manager-only methods reject other callers with `Unauthorized`, and the vault rejects reentrant mutations with `ReentrantCall`. Reservation requires sufficient free cash and consent, deletes that lender's standing commitment for the ID and moves cash from free to reserved. Activation supplies the registered lender and signed cap. The testnet manager limits registered caps and principal to 300 cMOCK and cumulative lifetime principal to 300 cMOCK; those limits do not apply to the vault's standalone setter or deposits. Outstanding draw principal is separate from vault liquidity.
- `withdraw(uint256)` emits `LiquidityWithdrawn(address,uint256)` and requires a positive amount no greater than the sender's current `free` balance. Excess raises `InsufficientLiquidity`. Reserved liquidity is already excluded from free cash. Standing consent, outstanding principal, other lenders' balances and vault surplus do not add to or independently reduce that free balance.

## Execution and accounting

The E2E-1 wallet, origin, deployment and account checks are reused. Historical mode retains its signed-write restrictions and existing unsigned controls. Mocked sends use the same synthetic method and never call external RPC. The exact selector, destination, calldata and zero value are checked against a reconstructed operation. Only a verified lender manifest enables the three additional calls. The simulation re-reads lender balances, allowance and reservation status, verifies six decimals, performs the canonical call and checks native gas. A draft is invalidated if wallet context, inputs or displayed state change. Approval and deposit have distinct consent prompts.

| Operation | Preconditions | Expected event and independently read state |
| --- | --- | --- |
| Approve | Bounded amount and verified token/spender | Exact Approval owner, spender and amount. Allowance equals the requested value. |
| Deposit | Positive amount within token balance and allowance | Exact LiquidityDeposited lender and amount. Wallet token decreases, vault token/free/total free increase, finite allowance decreases. Reserved balances and commitment stay fixed. |
| Set or revoke commitment | Fixed nonzero fixture ID and absent reservation record | Exact CommitmentSet lender, ID and amount. Only the lender's fixture commitment changes. |
| Withdraw | Positive amount within on-chain free balance | Exact LiquidityWithdrawn lender and amount. Wallet token increases, vault token/free/total free decrease. Allowance, reservation and commitment stay fixed. |

The receipt observer verifies the original hash, sender, destination, input and value. For vault operations, it compares independent calls at the parent and receipt blocks and requires a single transaction in the canonical fixture block before attributing the state changes. Multiple transactions in the block, inconsistent events or divergent state yield an unexpected outcome. Temporary post-receipt RPC errors keep the state at transaction confirmed, financial verification pending. The watcher continues tracking the original transaction when the wallet changes. Uncertain submission stays locked in the current view and never triggers an automatic resend.

## Local run plan

The isolated lender starts with 10 cMOCK and zero allowance, free liquidity, reservations and commitment. The plan is to approve 5 cMOCK, deposit 3, commit 2 under the fixed ID, reject a 4 cMOCK withdrawal and withdraw 1. The expected ending wallet/vault/free balances are 8/2/2 cMOCK, allowance 2, commitment 2 and reserved liquidity zero. Reset must restore the funded baseline and remove the four receipts.

## Observed local transactions

Chromium used the built-in Anvil wallet and accepted four native consent dialogs. All four transactions mined successfully on the isolated Base fixture. A separate client decoded the events and checked the balances after each receipt. A deposit without allowance and the excessive withdrawal were blocked without a consent dialog or transaction. The 2 cMOCK standing commitment left vault cash and free liquidity unchanged.

The fixture lender was `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65`. The spender and vault were `0x23dB4a08f2272df049a4932a4Cc3A6Dc1002B33E`.

| Block | Event and amount (base units) | Transaction hash | Wallet | Vault | Allowance | Free | Reserved | Commitment |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | Approval 5000000 | `0x5a905b060bd6a7f1bc0a2c3820c146209b845005e4df60aed42051e3ae303964` | 10000000 | 0 | 5000000 | 0 | 0 | 0 |
| 11 | LiquidityDeposited 3000000 | `0x01ab8124faea53cb893d6b1bc1b558e878929585f04f4b63b27e1f99f1ac39d6` | 7000000 | 3000000 | 2000000 | 3000000 | 0 | 0 |
| 12 | CommitmentSet 2000000 | `0x84ae326b6d2c429e1942d58468e645a0236d2b122244fb8fa7fa4e7863c2e9ad` | 7000000 | 3000000 | 2000000 | 3000000 | 0 | 2000000 |
| 13 | LiquidityWithdrawn 1000000 | `0xe8656b4589254dc13bfcd39dea030199d04da02df3d56aa23e2b1b630bdcff71` | 8000000 | 2000000 | 2000000 | 2000000 | 0 | 2000000 |

The CommitmentSet log included the fixed fixture ID. Total free and total reserved matched this sole funded lender at every step.

Reset restored all three deployment snapshots. Independent reads confirmed the funded lender's 10 cMOCK balance, zero allowance, free and reserved balances, zero commitment, original Base head 9, and absence of all four receipts. The local API rejected a borrower attempting to prepare commitment (400), activation outside the allowlist (422) and POST (405).

## Changed files

- `frontend/lib/approval-policy.ts`, `approval-wallet.ts`, `local-approval.ts`, `lender-accounting.ts` add the operation allowlist, explicit consent, anchored state reads and accounting reconciliation.
- `frontend/app/api/financial/approval/route.ts`, `frontend/lib/financial-reads.ts`, `financial-environment.ts` add the read-only lender intent and fixture configuration support.
- `frontend/components/approval-lifecycle.tsx` and `live-financial.tsx` integrate the lender ledger, operation choices and verification status in the existing dashboard design.
- `frontend/scripts/local-financial.mjs` adds opt-in lender funding and configuration. The default approval-only fixture remains available.
- `frontend/tests/approval.browser.mjs` and `lender-accounting.test.ts` extend browser coverage and test contract-derived accounting and gating.
- `docs/e2e/E2E-ARCHITECTURE.md`, `E2E-ROADMAP.md` and this report describe the commands, evidence and E2E-3 acceptance criteria.

## Verification results

| Check | Result |
| --- | --- |
| Lint, typecheck and production build | Passed. Next.js reported its existing multiple-lockfile warning. |
| Frontend unit and isolation tests | 31 passed, 0 failed. The 27 baseline tests remain and four lender tests were added. |
| Foundry vault and invariant tests | 22 passed, 0 failed. The accounting invariant ran 256 cases and 16,384 calls with zero reverts. Foundry emitted its invariant target introspection warnings. |
| Foundry contract lifecycle reference tests | 2 passed, 0 failed. |
| Local lender fixture and reset | Passed. Four browser-consented transactions mined and reconciled. The two blocked attempts did not reach consent. |
| Mocked lender browser journeys | Six journey groups passed at both 375 px and 1440 px. Coverage includes approval followed by deposit, deposit with allowance already present, both deposit blockers, commitment and blocked modification, eligible and excessive withdrawal, rejection, simulation failure, reversion, stale preparation, duplicate clicks and pending reconciliation recovery after wallet changes. |
| Retained E2E-1 and historical browser checks | All 13 E2E-1 mocked scenarios passed. The historical browser check prepared an unsigned draft and made zero wallet transaction requests. |
| Retained unsigned-draft browser regression | Passed at 375 px and 1440 px. |
| `git diff --check` | Passed, with additional whitespace checks for new milestone text files. |

Local evidence uses the built-in disposable Anvil wallet and simulated consent input through Chromium CDP. External wallet extensions, public chain execution and actual Reactive delivery remain outside verification. The commitment remains standing consent against an unregistered fixture ID. Reservations were exercised in the existing Foundry tests. The browser watcher remains scoped to the mounted dashboard view.

See [architecture and commands](E2E-ARCHITECTURE.md) and [E2E-3 acceptance criteria](E2E-ROADMAP.md#e2e-3-acceptance-criteria).
