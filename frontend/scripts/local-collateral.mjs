import { readFile } from 'node:fs/promises';
import { createPublicClient, encodeFunctionData, hashTypedData, http, recoverAddress } from 'viem';
import { baseSepolia, unichainSepolia } from 'viem/chains';
import { localEndpoints } from '../lib/financial-environment.ts';
import { CollateralVault, TestnetCreditManager } from '../lib/abis/live.ts';

const mode = process.argv[2];
const id = process.argv[3];
if (!['bind', 'lock', 'attest', 'verify', 'commit', 'oracle'].includes(mode) || !/^0x[0-9a-fA-F]{64}$/.test(id ?? '')) throw new Error('Usage: node scripts/local-collateral.mjs <bind|lock|attest|verify|commit|oracle> <agreementId>');
const manifest = JSON.parse(await readFile('/tmp/covenant-e2e-0-local.json', 'utf8'));
if (manifest.environment !== 'local' || !manifest.roles?.binder || !manifest.roles?.operator || !manifest.roles?.attestors?.length) throw new Error('The local fixture manifest has no operator roles.');
const base = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0 }) });
const unichain = createPublicClient({ chain: unichainSepolia, transport: http(localEndpoints.unichain, { retryCount: 0 }) });
const manager = { address: manifest.base.manager, abi: TestnetCreditManager };
const custody = { address: manifest.unichain.vault, abi: CollateralVault };
const verifierAbi = JSON.parse(await readFile(new URL('../../out/CollateralAttestationVerifier.sol/CollateralAttestationVerifier.json', import.meta.url), 'utf8')).abi;
const custodyAbi = JSON.parse(await readFile(new URL('../../out/CollateralVault.sol/CollateralVault.json', import.meta.url), 'utf8')).abi;
const verifier = { address: manifest.base.verifier, abi: verifierAbi };
const tx = async (client, from, to, data, value = 0n) => {
  const hash = await client.request({ method: 'eth_sendTransaction', params: [{ from, to, data, value: `0x${value.toString(16)}` }] });
  for (let attempt = 0; attempt < 40; attempt++) {
    const receipt = await client.getTransactionReceipt({ hash });
    if (receipt.status !== 'success') throw new Error('Local collateral transaction reverted.');
    return { hash, receipt };
  }
  throw new Error('Local collateral transaction did not confirm.');
};
const [terms, state] = await base.readContract({ ...manager, functionName: 'agreement', args: [id] });
if (state !== 1 && state !== 2) throw new Error('Agreement must be Draft or Active.');

if (mode === 'bind') {
  if (terms.collateralVault.toLowerCase() !== manifest.unichain.vault.toLowerCase()) throw new Error('Agreement collateral vault differs from the local custody deployment.');
  const data = encodeFunctionData({ abi: custodyAbi, functionName: 'bind', args: [id, terms.borrower, terms.collateralAmount] });
  const result = await tx(unichain, manifest.roles.binder, manifest.unichain.vault, data);
  console.log(JSON.stringify({ mode, agreementId: id, borrower: terms.borrower, amount: terms.collateralAmount.toString(), hash: result.hash, block: result.receipt.blockNumber.toString() }, null, 2));
} else if (mode === 'lock') {
  const data = encodeFunctionData({ abi: custodyAbi, functionName: 'lock', args: [id] });
  const result = await tx(unichain, terms.borrower, manifest.unichain.vault, data, terms.collateralAmount);
  console.log(JSON.stringify({ mode, agreementId: id, borrower: terms.borrower, amount: terms.collateralAmount.toString(), hash: result.hash, block: result.receipt.blockNumber.toString() }, null, 2));
} else if (mode === 'commit') {
  const vaultAbi = JSON.parse(await readFile(new URL('../../out/CreditLiquidityVault.sol/CreditLiquidityVault.json', import.meta.url), 'utf8')).abi;
  const data = encodeFunctionData({ abi: vaultAbi, functionName: 'setCommitment', args: [id, terms.cap] });
  const result = await tx(base, manifest.roles.lender, manifest.base.vault, data);
  console.log(JSON.stringify({ mode, agreementId: id, amount: terms.cap, hash: result.hash, block: result.receipt.blockNumber.toString() }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
} else if (mode === 'oracle') {
  const oracleAbi = JSON.parse(await readFile(new URL('../../out/DemoOracle.sol/DemoOracle.json', import.meta.url), 'utf8')).abi;
  const data = encodeFunctionData({ abi: oracleAbi, functionName: 'update', args: [4_000_000_000n] });
  const result = await tx(base, manifest.roles.operator, manifest.base.oracle, data);
  console.log(JSON.stringify({ mode, agreementId: id, valuePerEther: '4000000000', hash: result.hash, block: result.receipt.blockNumber.toString() }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
} else if (mode === 'verify') {
  const lot = await unichain.readContract({ ...custody, functionName: 'positionId', args: [id] });
  const position = await unichain.readContract({ ...custody, functionName: 'positions', args: [lot] });
  const accepted = await base.readContract({ ...verifier, functionName: 'verify', args: [id, terms.lotId, terms.borrower, terms.collateralAmount] });
  console.log(JSON.stringify({ mode, agreementId: id, lot, position, accepted }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
} else {
  const lot = await unichain.readContract({ ...custody, functionName: 'positionId', args: [id] });
  const position = await unichain.readContract({ ...custody, functionName: 'positions', args: [lot] });
  if (position[3] !== 1 || position[1].toLowerCase() !== id.toLowerCase() || position[0].toLowerCase() !== terms.borrower.toLowerCase() || position[2] !== terms.collateralAmount) throw new Error('Actual source-chain collateral position does not match the agreement.');
  const logs = await unichain.getLogs({ address: manifest.unichain.vault, event: { type: 'event', name: 'CollateralLocked', inputs: [
    { indexed: true, name: 'agreementId', type: 'bytes32' }, { indexed: true, name: 'positionId', type: 'bytes32' },
    { indexed: true, name: 'borrower', type: 'address' }, { indexed: false, name: 'amount', type: 'uint256' },
  ] }, args: { agreementId: id }, fromBlock: BigInt(manifest.unichain.deploymentBlock), toBlock: 'latest' });
  if (logs.length !== 1) throw new Error('Expected exactly one source collateral lock event.');
  const event = logs[0];
  const sourceBlock = await unichain.getBlock({ blockNumber: event.blockNumber });
  const termsHash = await base.readContract({ ...manager, functionName: 'termsHash', args: [terms] });
  const [signerEpoch, policyVersion] = await Promise.all([
    base.readContract({ ...verifier, functionName: 'signerEpoch' }), base.readContract({ ...verifier, functionName: 'policyVersion' }),
  ]);
  const expiresAt = BigInt((await base.getBlock()).timestamp) + 900n;
  const attestation = {
    sourceChainId: 1301n, sourceVault: manifest.unichain.vault, destinationChainId: 84532n, destinationVerifier: manifest.base.verifier,
    destinationManager: manifest.base.manager, sourceBlockNumber: event.blockNumber, sourceBlockHash: sourceBlock.hash, sourceTxHash: event.transactionHash,
    sourceLogIndex: BigInt(event.logIndex), agreementId: id, lotId: terms.lotId, borrower: terms.borrower, collateralAmount: terms.collateralAmount,
    termsHash, signerEpoch, policyVersion, expiresAt,
  };
  const types = { CollateralLockAttestationV1: [
    { name: 'sourceChainId', type: 'uint256' }, { name: 'sourceVault', type: 'address' }, { name: 'destinationChainId', type: 'uint256' },
    { name: 'destinationVerifier', type: 'address' }, { name: 'destinationManager', type: 'address' }, { name: 'sourceBlockNumber', type: 'uint256' },
    { name: 'sourceBlockHash', type: 'bytes32' }, { name: 'sourceTxHash', type: 'bytes32' }, { name: 'sourceLogIndex', type: 'uint256' },
    { name: 'agreementId', type: 'bytes32' }, { name: 'lotId', type: 'bytes32' }, { name: 'borrower', type: 'address' }, { name: 'collateralAmount', type: 'uint256' },
    { name: 'termsHash', type: 'bytes32' }, { name: 'signerEpoch', type: 'uint64' }, { name: 'policyVersion', type: 'uint64' }, { name: 'expiresAt', type: 'uint64' },
  ] };
  const domain = { name: 'CovenantCollateralAttestation', version: '1', chainId: 84532, verifyingContract: manifest.base.verifier };
  const typed = { domain, types, primaryType: 'CollateralLockAttestationV1', message: attestation };
  const digest = hashTypedData(typed);
  const signatures = [];
  for (const signer of manifest.roles.attestors.slice(0, 3)) {
    const signature = await base.request({ method: 'eth_signTypedData_v4', params: [signer, JSON.stringify(typed, (_, value) => typeof value === 'bigint' ? value.toString() : value)] });
    if (typeof signature !== 'string' || (await recoverAddress({ hash: digest, signature })).toLowerCase() !== signer.toLowerCase()) throw new Error('Committee signature recovery failed.');
    signatures.push(signature);
  }
  const data = encodeFunctionData({ abi: verifierAbi, functionName: 'acceptLock', args: [attestation, signatures] });
  const result = await tx(base, manifest.roles.operator, manifest.base.verifier, data);
  const accepted = await base.readContract({ ...verifier, functionName: 'verify', args: [id, terms.lotId, terms.borrower, terms.collateralAmount] });
  if (!accepted) throw new Error('Attestation receipt did not produce accepted verifier state.');
  console.log(JSON.stringify({ mode, agreementId: id, digest, sourceBlock: event.blockNumber, sourceBlockHash: sourceBlock.hash, sourceTxHash: event.transactionHash, sourceLogIndex: event.logIndex, attestationTxHash: result.hash, attestationBlock: result.receipt.blockNumber, signers: manifest.roles.attestors.slice(0, 3), accepted }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
}
