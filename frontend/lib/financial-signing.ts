import { encodeAbiParameters, encodeFunctionData, getAbiItem, serializeTypedData, hashTypedData, hashStruct, keccak256, recoverAddress, zeroHash, type AbiParameterToPrimitiveType, type Address, type Hex } from 'viem';
import { TestnetCreditManager } from './abis/live.ts';

const registration = getAbiItem({ abi: TestnetCreditManager, name: 'register' });
export const signingTypes = { Terms: registration.inputs[0].components } as const;

type Terms = AbiParameterToPrimitiveType<typeof registration.inputs[0], 'inputs'>;

export type SerializedTerms = { [K in keyof Terms]: Terms[K] extends bigint ? string : Terms[K] };

export function restoreTerms(message: SerializedTerms) {
  return Object.fromEntries(signingTypes.Terms.map(field => [
    field.name, field.type === 'uint256' || field.type === 'uint64' ? BigInt(message[field.name]) : message[field.name],
  ])) as Terms;
}

function hashTerms(terms: Terms) {
  return hashStruct({ data: { ...terms, lotId: zeroHash }, primaryType: 'Terms', types: signingTypes });
}

export function deriveAgreement(terms: Terms, chainId: number, manager: Address) {
  const message = { ...terms, lotId: zeroHash } as const;
  const domain = { name: 'Covenant', version: '3', chainId, verifyingContract: manager } as const;
  const typedData = { domain, types: signingTypes, primaryType: 'Terms', message } as const;
  const termsHash = hashTerms(terms);
  const id = keccak256(encodeAbiParameters(
    [{ type: 'string' }, { type: 'uint256' }, { type: 'address' }, { type: 'address' }, { type: 'address' }, { type: 'uint256' }, { type: 'bytes32' }],
    ['AGREEMENT_V1', BigInt(chainId), manager, terms.borrower, terms.lender, terms.borrowerNonce, termsHash],
  ));
  const lotId = keccak256(encodeAbiParameters(
    [{ type: 'string' }, { type: 'uint256' }, { type: 'address' }, { type: 'bytes32' }],
    ['LOT_V1', terms.collateralChainId, terms.collateralVault, id],
  ));
  return { typedData, id, lotId, termsHash, digest: hashTypedData(typedData) };
}

export function walletAgreementPayload(typedData: ReturnType<typeof deriveAgreement>['typedData']) {
  const domain = [
    { name: 'name', type: 'string' }, { name: 'version', type: 'string' },
    { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' },
  ] as const;
  const payload = { ...typedData, domain: { ...typedData.domain, chainId: BigInt(typedData.domain.chainId) }, types: { EIP712Domain: domain, ...typedData.types } };
  return serializeTypedData(payload as unknown as Parameters<typeof serializeTypedData>[0]);
}

export async function verifyAgreementSignature(digest: Hex, signature: Hex, expected: Address) {
  if (!/^0x[0-9a-fA-F]{130}$/.test(signature) || !['1b', '1c'].includes(signature.slice(-2).toLowerCase()) ||
        BigInt('0x' + signature.slice(66, 130)) > 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n) {
      throw new Error('Use a 65-byte, canonical ECDSA signature with v = 27 or 28.');
    }
  const signer = await recoverAddress({ hash: digest, signature });
  if (signer.toLowerCase() !== expected.toLowerCase()) throw new Error('Signatures must match the borrower and lender roles.');
  return signer;
}

export async function registrationCalldata(terms: Terms, chainId: number, manager: Address, borrowerSignature: Hex, lenderSignature: Hex) {
  const { digest, lotId } = deriveAgreement(terms, chainId, manager);
  await Promise.all([
    verifyAgreementSignature(digest, borrowerSignature, terms.borrower),
    verifyAgreementSignature(digest, lenderSignature, terms.lender),
  ]);
  return encodeFunctionData({ abi: TestnetCreditManager, functionName: 'register', args: [{ ...terms, lotId }, borrowerSignature, lenderSignature] });
}
