import { useCallback, useRef, useState } from 'react';

export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback((message, type = 'success') => {
    counter.current += 1;
    const id = counter.current;
    setToasts((t) => [...t.slice(-3), { id, message, type }]);
  }, []);

  return { toasts, push, dismiss };
}

