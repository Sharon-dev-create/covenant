import { readFile } from 'node:fs/promises';
import { createPublicClient, encodeFunctionData, http, parseAbi } from 'viem';
import { baseSepolia, unichainSepolia } from 'viem/chains';
import { localEndpoints } from '../lib/financial-environment.ts';

const mode = process.argv[2];
const id = process.argv[3];
if (!['quote', 'reconcile', 'duplicate'].includes(mode) || !/^0x[0-9a-fA-F]{64}$/.test(id ?? '')) throw new Error('Usage: node scripts/local-repayment.mjs <quote|reconcile|duplicate> <agreementId>');
const manifest = JSON.parse(await readFile('/tmp/covenant-e2e-0-local.json', 'utf8'));
const base = createPublicClient({ chain: baseSepolia, transport: http(localEndpoints.base, { retryCount: 0 }) });
const unichain = createPublicClient({ chain: unichainSepolia, transport: http(localEndpoints.unichain, { retryCount: 0 }) });
const manager = { address: manifest.base.manager, abi: parseAbi([
  'function agreement(bytes32 id) view returns ((address borrower,address lender,address collateralVault,uint256 collateralChainId,bytes32 lotId,uint256 collateralAmount,address market,address debtor,bytes32 policy,uint256 cap,uint256 autonomousRepayment,uint256 maxHealth,uint256 borrowerNonce,uint256 lenderNonce,uint64 consentDeadline,uint64 drawDeadline,uint64 maturity,uint64 grace,uint16 ltvBps) terms,uint8 state,bytes32 reservationId)',
  'function debtPreview(bytes32 id) view returns (uint256 principal,uint256 interest,uint256 totalPayable)',
  'function totalInterestAccrued(bytes32 id) view returns (uint256)', 'function totalInterestPaid(bytes32 id) view returns (uint256)',
  'function totalPrincipalPaid(bytes32 id) view returns (uint256)',
]) };
const token = { address: manifest.base.token, abi: parseAbi(['function balanceOf(address) view returns(uint256)', 'function allowance(address,address) view returns(uint256)']) };
const vault = { address: manifest.base.vault, abi: parseAbi(['function free(address) view returns(uint256)', 'function reserved(address) view returns(uint256)', 'function totalFree() view returns(uint256)', 'function totalReserved() view returns(uint256)']) };
const custody = { address: manifest.unichain.vault, abi: parseAbi(['function positionId(bytes32) view returns(bytes32)', 'function positions(bytes32) view returns(address borrower,bytes32 agreementId,uint256 amount,uint8 state)']) };
const borrower = manifest.roles.borrower;
const lender = manifest.roles.lender;

async function read() {
  const [agreement, preview, borrowerBalance, vaultBalance, allowance, lenderFree, lenderReserved, totalFree, totalReserved, positionId] = await Promise.all([
    base.readContract({ ...manager, functionName: 'agreement', args: [id] }),
    base.readContract({ ...manager, functionName: 'debtPreview', args: [id] }),
    base.readContract({ ...token, functionName: 'balanceOf', args: [borrower] }),
    base.readContract({ ...token, functionName: 'balanceOf', args: [vault.address] }),
    base.readContract({ ...token, functionName: 'allowance', args: [borrower, vault.address] }),
    base.readContract({ ...vault, functionName: 'free', args: [lender] }),
    base.readContract({ ...vault, functionName: 'reserved', args: [lender] }),
    base.readContract({ ...vault, functionName: 'totalFree' }),
    base.readContract({ ...vault, functionName: 'totalReserved' }),
    unichain.readContract({ ...custody, functionName: 'positionId', args: [id] }),
  ]);
  const position = await unichain.readContract({ ...custody, functionName: 'positions', args: [positionId] });
  return { agreementState: agreement[1], reservationId: agreement[2], principal: preview[0], interest: preview[1], totalPayable: preview[2], borrowerBalance, vaultBalance, allowance, lenderFree, lenderReserved, totalFree, totalReserved, lifetime: await base.readContract({ address: manager.address, abi: parseAbi(['function lifetimePrincipalCreated() view returns(uint256)']), functionName: 'lifetimePrincipalCreated' }), collateral: { positionId, borrower: position[0], agreementId: position[1], amount: position[2], state: position[3] } };
}

if (mode === 'quote') {
  const state = await read();
  console.log(JSON.stringify({ mode, agreementId: id, principal: state.principal, interest: state.interest, totalPayable: state.totalPayable, borrowerBalance: state.borrowerBalance, allowance: state.allowance }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
} else if (mode === 'reconcile') {
  const state = await read();
  console.log(JSON.stringify({ mode, agreementId: id, ...state }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
} else {
  const before = await read();
  const data = encodeFunctionData({ abi: parseAbi(['function repay(bytes32,uint256,uint256)']), functionName: 'repay', args: [id, 1000138n, 1n] });
  let rejected = false;
  try { await base.call({ account: borrower, to: manager.address, data }); } catch { rejected = true; }
  const after = await read();
  if (!rejected) throw new Error('Duplicate repayment unexpectedly simulated successfully.');
  if (JSON.stringify(before, (_, value) => typeof value === 'bigint' ? value.toString() : value) !== JSON.stringify(after, (_, value) => typeof value === 'bigint' ? value.toString() : value)) throw new Error('Duplicate repayment changed financial state.');
  console.log(JSON.stringify({ mode, agreementId: id, rejected, unchanged: true, state: after }, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
}
