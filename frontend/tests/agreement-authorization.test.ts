import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { zeroHash, type Hex } from 'viem';
import { validateAgreement, registrationTransaction, type AgreementDraft, type Signatures } from '../lib/agreement-authorization.ts';
import { deriveAgreement, verifyAgreementSignature, walletAgreementPayload } from '../lib/financial-signing.ts';
import { financial } from '../lib/financial-deployment.ts';

const address = (n: string) => ('0x' + n.repeat(40)) as Hex;
const hash = (n: string) => ('0x' + n.repeat(64)) as Hex;
const terms = {
  borrower: address('1'), lender: address('2'), collateralVault: address('3'), collateralChainId: 1301n, lotId: zeroHash,
  collateralAmount: 1n, market: address('4'), debtor: address('1'), policy: ('0x' + '0'.repeat(63) + '1') as Hex,
  cap: 2000000n, autonomousRepayment: 1000000n, maxHealth: 1n, borrowerNonce: 0n, lenderNonce: 0n,
  consentDeadline: 100n, drawDeadline: 200n, maturity: 300n, grace: 1n, ltvBps: 5000,
};
const context = {
  environment: 'mocked', chainId: 84532, deployment: hash('a'), manager: address('5'), managerCodeHash: hash('b'),
  borrower: terms.borrower, lender: terms.lender, collateralVault: terms.collateralVault, market: terms.market,
  account: terms.lender, token: address('6'), spender: address('7'),
} as const;
const draft = JSON.parse(JSON.stringify({ ...deriveAgreement(terms, 84532, context.manager), authorization: context, blockNumber: '1' },
  (_, value) => typeof value === 'bigint' ? String(value) : value)) as AgreementDraft;

test('authorization reconstructs the exact normalized terms, identifiers and domain', () => {
  const { canonical } = validateAgreement(draft, 'mocked');
  assert.equal(canonical.digest, draft.digest);
  const payload = JSON.parse(walletAgreementPayload(canonical.typedData));
  assert.deepEqual(payload.domain, { ...canonical.typedData.domain, chainId: String(canonical.typedData.domain.chainId) });
  assert.deepEqual(payload.types.EIP712Domain.map((field: { name: string }) => field.name), ['name', 'version', 'chainId', 'verifyingContract']);
  assert.throws(() => validateAgreement(draft, 'local'));
  for (const domain of [
    { ...draft.typedData.domain, chainId: 1 },
    { ...draft.typedData.domain, verifyingContract: address('8') },
    { ...draft.typedData.domain, version: '2' },
  ]) assert.throws(() => validateAgreement({ ...draft, typedData: { ...draft.typedData, domain } } as AgreementDraft, 'mocked'));
  const swapped = [...draft.typedData.types.Terms].reverse();
  assert.throws(() => validateAgreement({ ...draft, typedData: { ...draft.typedData, types: { Terms: swapped } } } as unknown as AgreementDraft, 'mocked'));
});

test('modified amounts, nonce, digest, parties and historical manager are refused', () => {
  for (const message of [
    { ...draft.typedData.message, borrowerNonce: '1' },
    { ...draft.typedData.message, cap: '2000001' },
    { ...draft.typedData.message, borrower: address('9') },
  ]) assert.throws(() => validateAgreement({ ...draft, typedData: { ...draft.typedData, message } }, 'mocked'));
  assert.throws(() => validateAgreement({ ...draft, digest: hash('c') }, 'mocked'));
  assert.throws(() => validateAgreement({ ...draft, authorization: { ...context, manager: financial.base.manager } }, 'mocked'));
});

test('registration rejects alternate callers, incomplete signatures and malformed authorization', async () => {
  await assert.rejects(registrationTransaction(draft, {}, address('9'), 'mocked'), /verified local agreement party/);
  await assert.rejects(registrationTransaction(draft, {}, terms.lender, 'mocked'), /Both authorization/);
  await assert.rejects(verifyAgreementSignature(draft.digest, '0x00', terms.borrower), /canonical/);
  await assert.rejects(verifyAgreementSignature(draft.digest, ('0x' + '1'.repeat(64) + 'f'.repeat(64) + '1b') as Hex, terms.borrower), /canonical/);
});

test('both synthetic signatures must recover to their expected parties on the identical digest', async () => {
  const fixture = JSON.parse(readFileSync(new URL('fixtures/agreement-mock.json', import.meta.url), 'utf8')) as {
    draft: AgreementDraft; signatures: Required<Signatures>;
  };
  const { context, canonical } = validateAgreement(fixture.draft, 'mocked');
  assert.equal(await verifyAgreementSignature(canonical.digest, fixture.signatures.lender, context.lender), context.lender);
  assert.equal(await verifyAgreementSignature(canonical.digest, fixture.signatures.borrower, context.borrower), context.borrower);
  assert.equal((await registrationTransaction(fixture.draft, fixture.signatures, context.borrower, 'mocked')).to, context.manager);
  await assert.rejects(verifyAgreementSignature(hash('a'), fixture.signatures.borrower, context.borrower));
  await assert.rejects(registrationTransaction(fixture.draft, {
    borrower: fixture.signatures.lender, lender: fixture.signatures.borrower,
  }, context.borrower, 'mocked'));
});
