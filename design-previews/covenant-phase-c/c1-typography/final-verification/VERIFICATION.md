# Phase C1.1 targeted verification

All provider responses and unusually large values in this directory are synthetic test fixtures. No transaction was signed or broadcast and no real funds or wallet were used.

| Requirement | Status | Evidence and limits |
| --- | --- | --- |
| Connected wallet, address, network, controls | PASS | `results.json` and `wallet-{width}.png` cover all seven requested widths. A deterministic EIP-1193 mock returned a synthetic account. The network selector changed from Base to Unichain and Disconnect returned the interface to its disconnected state. `connect-results.json` records a separate connect-button test at 320px. The abbreviated account is focusable, with its full value in the accessible name and title. |
| Connected lender balance | PASS | `balance-results.json` covers the live-liquidity component with a mocked response at all seven widths. `balance-320.png` and `balance-1440.png` show the synthetic uint256-range token balance. This is a UI test, not a live balance verification. |
| Account menu | NOT APPLICABLE | The application has no account menu; it provides address, network selector and Disconnect controls. |
| Wallet extension UI | NOT APPLICABLE | External extension screens are outside application CSS and were not opened. |
| Application transaction confirmation, signature, submission and rejection screens | NOT APPLICABLE | The current UI prepares unsigned drafts and does not implement a wallet-signing or transaction-submission interface. No such confirmation or rejection dialog exists to exercise. |
| Pending, confirmed and reverted receipt presentation | PASS | `receipt-results.json` measures 21 isolated fixtures across the requested widths; `receipt-*.png` captures the 320px and 1440px states. These reproduce the current receipt lookup's presentation, not live transaction execution. |
| Financial amounts and identifiers | PASS | `results.json` and `stress-{width}.png` cover synthetic collateral, credit, repayment, interest, balance, position ID and transaction hash values, including the maximum uint256 base-unit magnitude, at all seven widths. No document-level overflow or bounding-box escape from the immediate container was detected. The 320px screenshot was manually inspected. |
| Table, draft and input access | PASS | The oversized table and draft remain in contained horizontal scroll regions. `keyboard-scroll.json` records ArrowRight scrolling at 320px for both, and End reaching the last digit of the 78-character amount input. The unsigned draft was made keyboard-focusable. |
| Typography | PASS | `results.json`, `balance-results.json` and `receipt-results.json` contain measured text styles. The wallet selector initially computed `normal` line-height; its styling was corrected and the seven-width rerun computed Manrope 16px/24px. |
| Actual blockchain confirmation or live-wallet operation | NOT VERIFIED | The checks intentionally used isolated mocks and made no claim about live confirmation or the external wallet. To check manually, connect an installed testnet wallet, inspect the account and network controls, disconnect, and use the read-only receipt lookup with a known public transaction hash. Do not send a transaction. |

The test scripts used are included for reproducibility; they run against a separately started local production server and create mock state only in the browser process. They do not modify the application or its data.
