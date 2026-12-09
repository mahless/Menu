import React, { createContext, useCallback, useContext, useEffect, useId, useRef } from 'react';

interface ModalEntry {
  id: string;
  close: () => void;
}

interface BackNavigationContextValue {
  registerModal: (id: string, close: () => void) => void;
  unregisterModal: (id: string, closedViaBack?: boolean) => void;
  getOpenModalIds: () => string[];
  closeTopModalFromBack: () => boolean;
  consumeSuppressedPopstate: () => boolean;
}

const BackNavigationContext = createContext<BackNavigationContextValue | null>(null);

export const BackNavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const stackRef = useRef<ModalEntry[]>([]);
  const suppressNextPopRef = useRef(false);

  const registerModal = useCallback((id: string, close: () => void) => {
    if (stackRef.current.some((m) => m.id === id)) return;
    stackRef.current = [...stackRef.current, { id, close }];
    window.history.pushState(
      { ...(window.history.state ?? {}), __modalId: id },
      '',
      window.location.href,
    );
  }, []);

  const unregisterModal = useCallback((id: string, closedViaBack: boolean = false) => {
    const exists = stackRef.current.some((m) => m.id === id);
    if (!exists) return;
    stackRef.current = stackRef.current.filter((m) => m.id !== id);
    if (!closedViaBack && window.history.state?.__modalId === id) {
      suppressNextPopRef.current = true;
      window.history.back();
    }
  }, []);

  const getOpenModalIds = useCallback(() => {
    return stackRef.current.map((m) => m.id);
  }, []);

  const closeTopModalFromBack = useCallback(() => {
    const top = stackRef.current[stackRef.current.length - 1];
    if (!top) return false;
    stackRef.current = stackRef.current.slice(0, -1);
    top.close();
    return true;
  }, []);

  const consumeSuppressedPopstate = useCallback(() => {
    if (suppressNextPopRef.current) {
      suppressNextPopRef.current = false;
      return true;
    }
    return false;
  }, []);

  return (
    <BackNavigationContext.Provider
      value={{
        registerModal,
        unregisterModal,
        getOpenModalIds,
        closeTopModalFromBack,
        consumeSuppressedPopstate,
      }}
    >
      {children}
    </BackNavigationContext.Provider>
  );
};

export function useBackNavigationContext() {
  return useContext(BackNavigationContext);
}

/**
 * Registers an open modal/dialog onto the mobile Back button stack.
 * When the user presses hardware Back, the modal closes instead of navigating away.
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void): void {
  const ctx = useContext(BackNavigationContext);
  const id = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closedViaBackRef = useRef(false);

  useEffect(() => {
    if (!ctx || !isOpen) return;
    closedViaBackRef.current = false;

    const handleClose = () => {
      closedViaBackRef.current = true;
      onCloseRef.current();
    };

    ctx.registerModal(id, handleClose);

    return () => {
      ctx.unregisterModal(id, closedViaBackRef.current);
    };
  }, [ctx, id, isOpen]);
}
