import type { PoolClient } from 'pg';

export interface TransactionPool {
  connect(): Promise<PoolClient>;
}

export type TransactionWork<T> = (client: PoolClient) => Promise<T>;

export const withTransaction = async <T>(
  work: TransactionWork<T>,
  transactionPool?: TransactionPool,
): Promise<T> => {
  // Resolve the Resource API's shared pool lazily. Isolated services such as
  // the Authentication Issuer pass their dedicated pool and must not import
  // the Resource API config (which requires GHM_RUNTIME_DATABASE_URL).
  const resolvedPool = transactionPool ?? (await import('./pool')).pool;
  const client = await resolvedPool.connect();

  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};
