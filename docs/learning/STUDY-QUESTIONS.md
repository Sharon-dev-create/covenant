# Covenant study questions

Use these questions to test whether you can explain Covenant without relying on marketing shorthand. Answers should cite the implementation or specification, state whether the claim is implemented or proposed, and name any assumption. The accompanying [specification map](./SPECIFICATION-MAP.md) links each topic to code and tests.

## A. Product and economic design

1. What concrete delay/problem does a prearranged backstop aim to reduce? What risks does it leave unchanged?
2. Explain the difference between lender consent, commitment, reservation, cash spent, principal, accrued interest, and receivable.
3. Why does an unused commitment create no principal? What makes the lender's reserved balance unavailable for withdrawal?
4. Which party is exposed to opportunity cost while cash is reserved? Does the current agreement charge a commitment fee?
5. Why does a testnet callback demonstration not establish that Covenant prevents liquidation or can guarantee immediate liquidity?

## B. Terms, signatures and replay

6. Reconstruct the v3 `Terms` schema from source. Which values must be identical for both signers?
7. Why is `lotId` normalized to zero in the signed hash? How is its actual value derived without a hash cycle?
8. Which EIP-712 domain fields bind a signature to a manager and chain? What security properties would be lost if either were omitted?
9. What replay protection does EIP-712 itself omit, and how do Covenant's borrower/lender nonce maps, agreement ID, state guard and operation IDs address it?
10. Why are borrower and lender nonce spaces separate? What if one address acts in both roles?
11. What happens when a signature is invalid, a nonce has been used, or a different lot is submitted? Which state should remain unchanged?
12. Explain why the test signing vector is safe as public test data and why its test private keys must not secure funds.

## C. Capital and financial accounting

13. State the vault conservation equation `B = F + R + S` and define each term.
14. Given 1,000 cMOCK cash, 300 reserved and a 200 draw, compute free, reserved, vault cash and principal after execution. Why are principal and cash not the same ledger?
15. If an adapter reports a repayment amount but actual token/debt deltas disagree, what should the manager do? Why?
16. Derive the draw's maximum permitted amount from cap, remaining reservation, market debt, collateral LTV, policy and current risk checks.
17. Why is the maximum LTV a conservative upper bound rather than proof that collateral will cover debt after market movement?
18. Write the simple-interest formula with the actual denominator and explain the carry remainder.
19. Why must a final payoff round up a fractional smallest-unit remainder? What can happen if principal is extinguished one unit before full payoff?
20. Why are repayments applied to interest before principal in this implementation?
21. What ensures repayments credit the original lender instead of a caller-selected recipient?
22. Which ERC-20 edge behaviors are supported? Why reject inexact transfers and fee-on-transfer/rebasing tokens?
23. Does repayment restore the testnet manager's lifetime draw capacity? Explain the difference between cash replenishment and a monotonic lifetime cap.

## D. Agreement and lifecycle

24. Draw the states Absent, Draft, Active, Drawn, Defaulted and Closed. Which operations move between them?
25. What guards `register`, `activate`, risk observation, execution, repayment and default?
26. Why is risk sampled and revalidated instead of trusting an old signal payload?
27. Which race is serialized by Base transaction order when cancellation competes with execution?
28. What is the semantic difference between an expired pending operation and a closed agreement?
29. What exactly does `markDefault` change? Which claims and repayment paths remain valid afterward?
30. Why is default not equivalent to liquidation, collateral seizure, write-off, or lender recovery?

## E. Collateral and committee security

31. What does the Unichain `lock` operation actually prove on its own? What does it not prove to Base?
32. Enumerate the attestation's chain, contract, block, transaction, log, agreement, lot, borrower, amount, terms, epoch and expiry bindings.
33. What is the difference between verifying an authorized quorum's statement and verifying source-chain consensus/receipt inclusion cryptographically?
34. For a 3-of-4 committee, how many compromised signers can sign a false attestation? How many unavailable signers stop progress?
35. Why is a 3-of-4 committee of four keys held by one operator not four independent trust domains?
36. What does an evidence conflict do? Can it reverse a previously successful draw?
37. What is the verifier's expiry and rotation model? Why does rotation require reattestation?
38. What does the immutable emergency authority do, and what cannot it do?
39. Why can a Base-local ETH price estimate not establish Unichain custody or liquidation value?

## F. Reactive Omni, callbacks and cross-chain facts

40. Describe the path from an origin event to `react(LogRecord)` to `requestCallbackV_1_0` to a destination proxy call.
41. What are the roles of the Lasna system contract and destination callback proxy? Which asset pays each bill?
42. What is the injected first address argument? Why are both proxy caller and injected sender checks necessary?
43. How do Omni subscriptions filter logs? What does “exact equality only” imply for topic design?
44. Which `FinancialTrigger` fields and hashes prevent cross-chain/contract/agreement/generation replay?
45. Distinguish source log observation, Lasna transaction finality, callback request, destination callback execution and successful manager draw.
46. Why is an authenticated callback not proof of source event finality?
47. What happens when a callback fails? Does it necessarily cost nothing? What happens when provider debt is nonzero?
48. Does Reactive guarantee automatic redelivery or an application retry API? How does Covenant's bounded `retry` differ?
49. Why must an operator inspect destination state and receipt before requesting the same semantic operation again?
50. Why can there be no atomic rollback across the source, Reactive and destination chains? What state/ID/idempotency techniques reduce risk?
51. Explain why the three-second block timestamp gap in the historical result is not a latency SLA or wall-clock measurement.

## G. Omni versus Legacy

52. What does the current Omni architecture execute on Lasna, and which function does the system call?
53. What are the old `vm`/RVM and emitted `Callback` patterns associated with? Why should they not be copied as the current Covenant interface?
54. Which exact Omni library commit is documented, and is that full library imported by this repository?
55. How would you verify that a local interface still matches the live System and proxy behavior?
56. Why is a demo catalog useful as supplementary learning but weaker than version-pinned wire interfaces and current official docs for integration?

## H. Failure, recovery and implementation boundaries

57. Name at least five conditions that prevent activation or draw and describe whether they revert, skip, or preserve a pending operation.
58. Which failures are atomic inside Base, and which require explicit cross-chain reconciliation?
59. Where does collateral go after the borrower fully repays in the deployed implementation?
60. Is there a collateral release, borrower claim, liquidation, bridge-settlement, lender-recovery or write-off implementation? Cite the source, not a target design diagram.
61. What are the main oracle, mock-market, token, signer, provider, RPC and governance trust assumptions?
62. Which of these assurances are runtime-enforced and which depend on operator discipline or documentation?
63. How should a failure report distinguish “no request”, “request pending”, “receiver skipped”, “receiver reverted”, “manager drew”, and “receipt not finalized”?

## I. Tests and evidence

64. Which test suite checks nonce/domain/terms signatures? Which checks financial arithmetic? Which checks local mocked callbacks?
65. What can Foundry unit, fuzz and invariant tests establish? What do they not establish about live providers, cross-chain finality or real market behavior?
66. Which test explicitly verifies that the current collateral vault has no release path?
67. What would a useful independent ghost ledger track for free cash, reserved cash, principal, interest, lender receipts and collateral?
68. What evidence must correlate a live draw from signal to borrower repayment? Why are a Lasna callback request and a successful proxy receipt each insufficient alone?
69. Identify the historical agreement's draw, repayment and closure evidence. What remained locked afterward?
70. What deployment lifetime principal cap is encoded in the testnet wrapper? How much had been used by the recorded 200 cMOCK draw, and what distinction must be made between “remaining” and “available to reuse”?

## J. Capstone explanation

Prepare a five-minute explanation and a one-page diagram that:

1. Starts with the liquidity problem and identifies each actor.
2. Shows agreement signing, cash reservation, collateral lock/attestation, activation, risk signal, Omni callback, market repayment, principal creation and borrower repayment.
3. Labels each chain and distinguishes locally atomic actions from asynchronous cross-chain steps.
4. Annotates what evidence proves each step and who must be trusted.
5. Writes the cash conservation and interest equations.
6. Shows at least three failure paths, their recovery limits, and one default case.
7. Marks all simulated, testnet-only, historical, proposed and intentionally unsupported parts.
8. States plainly that the current vault has no collateral release/recovery mechanism.

You are ready to defend the architecture when you can answer these without conflating a signal with authorization, reservation with debt, committee signatures with source proof, default with recovery, or a callback request with successful execution.
