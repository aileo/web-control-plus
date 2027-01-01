import { useRef, useState } from 'react';
import { useCloseModal } from './useNavigation';
import { useErrorMessage } from '../../utils/error-message';
import type { DialogBusyProps } from '../../components/types';

// Manage one modal action's busy state, error reporting, and close behavior.
export default function useModalAction(
  onBusyChange: DialogBusyProps['onBusyChange']
) {
  const close = useCloseModal();
  // Block duplicate submits before the busy prop has time to rerender.
  const pending = useRef(false);
  const formatError = useErrorMessage();
  const [error, setError] = useState<{ cause: unknown } | null>(null);
  // Run a modal action once and expose its error and busy state.
  const run = async (action: () => Promise<unknown>) => {
    if (pending.current) return;
    pending.current = true;
    setError(null);
    onBusyChange(true);
    try {
      await action();
      close();
    } catch (cause) {
      setError({ cause });
    } finally {
      pending.current = false;
      onBusyChange(false);
    }
  };
  return {
    close,
    error: error == null ? null : formatError(error.cause),
    clearError: () => setError(null),
    run,
  };
}
