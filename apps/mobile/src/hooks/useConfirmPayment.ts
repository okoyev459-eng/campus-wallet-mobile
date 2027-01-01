import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useWallet } from '@/features/wallet/WalletProvider';

export type ConfirmResultPath = '/payments/result' | '/transfer/result';

/**
 * Shared logic for every "form -> PIN confirmation sheet -> result" flow.
 * The sheet stays open and shows the error if the service rejects the payment.
 */
export function useConfirmPayment() {
  const router = useRouter();
  const { refresh } = useWallet();
  const [visible, setVisible] = useState(false);

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);

  const confirm = useCallback(
    async (
      pin: string,
      action: (pin: string) => Promise<{ id: string }>,
      resultPath: ConfirmResultPath = '/payments/result',
    ) => {
      const tx = await action(pin);
      await refresh().catch(() => undefined);
      setVisible(false);
      router.replace({ pathname: resultPath, params: { txId: tx.id } });
    },
    [refresh, router],
  );

  return { visible, open, close, confirm };
}
