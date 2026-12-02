import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeFunctionData, zeroHash } from 'viem';
import { TestnetCreditManager } from '../lib/abis/live.ts';
import { deriveAgreement, registrationCalldata } from '../lib/financial-signing.ts';

const manager = '0x5B0091f49210e7B2A57B03dfE1AB9D08289d9294';
const borrower = '0xe05fcC23807536bEe418f142D19fa0d21BB0cfF7';
const lender = '0x0376AAc07Ad725E01357B1725B5ceC61aE10473c';
const terms = {
  borrower, lender, debtor: borrower, collateralVault: '0x0000000000000000000000000000000000000055',
  collateralChainId: 1301n, lotId: zeroHash, collateralAmount: 10n ** 18n,
  market: '0x0000000000000000000000000000000000000042', policy: '0x0000000000000000000000000000000000000000000000000000000000000001',
  cap: 500_000_000n, autonomousRepayment: 200_000_000n, maxHealth: 1_100_000_000_000_000_000n,
  borrowerNonce: 1n, lenderNonce: 10n, consentDeadline: 11000n, drawDeadline: 12000n, maturity: 13000n, grace: 100n, ltvBps: 5000,
} as const;
const borrowerSignature = '0xe859269fb9a75c1b6c9462164e3d29b6b45a1b09a46cf029fae6a04bd045e89c01a5718fd698d682a11f468a3eed9408bef49372082d1998278b92cfefdfa5951c';
const lenderSignature = '0xaccc5a349a152ff1a1253220a2979c69b024ecba15db7830daa2c4415c4e2b2d78e3927707572e3f9b42d8398c461d6197b94dcbf29f5948f6db7cd06157b7281c';

test('matches the documented Covenant v3 signing vector and encodes the derived lot', async () => {
  const data = deriveAgreement(terms, 31337, manager);
  assert.equal(data.termsHash, '0x68a098dca601dc92404b99a70d5c8e02dc28048d718c566e111f51c8a4b2f95a');
  assert.equal(data.digest, '0x5f96effdd1145a4f26cb13636e71ec8a15c7455e8c2124b53494d6f476c22f76');
  assert.equal(data.id, '0x9a6feae81eb522ed255e907548fac414b691acb459ec64dd14c01cc0bcab4a79');
  assert.equal(data.lotId, '0x1ed0ed3f7ed90759e91a056a5dd284c0e95bd503ea9478e16fc14a00553a5eba');
  assert.equal(deriveAgreement({ ...terms, lotId: data.lotId }, 31337, manager).digest, data.digest);
  const calldata = await registrationCalldata(terms, 31337, manager, borrowerSignature, lenderSignature);
  const decoded = decodeFunctionData({ abi: TestnetCreditManager, data: calldata });
  assert.equal(decoded.functionName, 'register');
  assert.equal(decoded.args[0].lotId, data.lotId);
  await assert.rejects(registrationCalldata(terms, 31337, manager, lenderSignature, borrowerSignature), /roles/);
  await assert.rejects(registrationCalldata(terms, 84532, manager, borrowerSignature, lenderSignature), /roles/);
});
