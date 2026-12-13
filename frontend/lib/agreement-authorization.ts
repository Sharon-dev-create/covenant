import { decodeFunctionData, isAddress, zeroHash, type Address, type Hex } from 'viem';
import { TestnetCreditManager } from './abis/live.ts';
import { financial } from './financial-deployment.ts';
import { deriveAgreement, registrationCalldata, restoreTerms } from './financial-signing.ts';
import { sameHex, validHash, type ApprovalContext } from './approval-policy.ts';
import type { FinancialResponses } from './financial-reads.ts';

export type AgreementDraft = FinancialResponses['signingDraft'];
type BaseAgreementContext = NonNullable<AgreementDraft['authorization']>;
export type AgreementContext = Omit<BaseAgreementContext, 'registry' | 'reactive' | 'receiver' | 'reporter'> & {
  registry?: Address;
  reactive?: Address;
  receiver?: Address;
  reporter?: Address;
};
export type Party = 'borrower' | 'lender';
export type Signatures = Partial<Record<Party, Hex>>;

export function validateAgreement(draft: AgreementDraft, environment: ApprovalContext['environment']) {
  const context = draft.authorization as AgreementContext | undefined;
  if ((environment !== 'local' && environment !== 'mocked') || !context || context.environment !== environment || context.chainId !== 84532 ||
      !validHash(context.deployment) || !validHash(context.managerCodeHash) ||
      !isAddress(context.manager, { strict: false }) || sameHex(context.manager, financial.base.manager) ||
      sameHex(context.borrower, context.lender) ||
      (environment === 'local' && (!context.anchor || !validHash(context.anchor.hash) || !context.collateralAnchor || !validHash(context.collateralAnchor.hash)))) {
    throw new Error('Unverified agreement deployment.');
  }
  const terms = restoreTerms(draft.typedData.message);
  if (!sameHex(terms.borrower, context.borrower) || !sameHex(terms.lender, context.lender) ||
      !sameHex(terms.debtor, terms.borrower) || !sameHex(terms.market, context.market) ||
      !sameHex(terms.collateralVault, context.collateralVault) || terms.collateralChainId !== 1301n ||
      terms.lotId !== zeroHash || BigInt(terms.policy) !== 1n) throw new Error('Agreement terms do not match the authorized fixture.');
  const canonical = deriveAgreement(terms, context.chainId, context.manager);
  const wire = (value: unknown) => JSON.stringify(value, (_, field) => typeof field === 'bigint' ? String(field) : field);
  if (wire(canonical.typedData) !== wire(draft.typedData) ||
      canonical.digest !== draft.digest || canonical.id !== draft.id || canonical.lotId !== draft.lotId ||
      canonical.termsHash !== draft.termsHash) throw new Error('Agreement schema, domain or digest changed.');
  return { context, terms, canonical };
}

export async function registrationTransaction(draft: AgreementDraft, signatures: Signatures, account: Address, environment: ApprovalContext['environment']) {
  const { context, terms, canonical } = validateAgreement(draft, environment);
  if (!sameHex(account, context.borrower) && !sameHex(account, context.lender)) throw new Error('Select a verified local agreement party.');
  if (!signatures.borrower || !signatures.lender) throw new Error('Both authorization signatures are required.');
  const data = await registrationCalldata(terms, context.chainId, context.manager, signatures.borrower, signatures.lender);
  const decoded = decodeFunctionData({ abi: TestnetCreditManager, data });
  if (decoded.functionName !== 'register' || decoded.args[0].lotId !== canonical.lotId) throw new Error('Unexpected registration calldata.');
  return { from: account, to: context.manager, data, value: '0x0' as const };
}
