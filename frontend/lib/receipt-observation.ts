import { TransactionNotFoundError, TransactionReceiptNotFoundError, type Hex, type TransactionReceipt } from 'viem';

type ReceiptClient = {
  getTransactionReceipt: (args: { hash: Hex }) => Promise<TransactionReceipt>;
  getTransaction: (args: { hash: Hex }) => Promise<{ blockNumber: bigint | null }>;
};

export async function observeReceipt(client: ReceiptClient, hash: Hex) {
  try {
    return { receipt: await client.getTransactionReceipt({ hash }) } as const;
  } catch (error) {
    if (!(error instanceof TransactionReceiptNotFoundError)) throw error;
    try {
      const tx = await client.getTransaction({ hash });
      return { status: tx.blockNumber === null ? 'Pending' : 'Receipt unavailable', block: null } as const;
    } catch (transactionError) {
      if (transactionError instanceof TransactionNotFoundError) return { status: 'Unknown transaction', block: null } as const;
      throw transactionError;
    }
  }
}
