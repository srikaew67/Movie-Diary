import { useCallback, useEffect, useRef } from "react";

export const SEARCH_DEBOUNCE_MS = 350;

export function useSearchRequest() {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef<AbortController | undefined>(undefined);

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    request.current?.abort();
    request.current = undefined;
  }, []);

  useEffect(() => cancel, [cancel]);

  const run = useCallback(
    (search: (signal: AbortSignal) => Promise<void>, delay = 0) => {
      cancel();
      const controller = new AbortController();
      request.current = controller;
      const start = () => {
        timer.current = undefined;
        void search(controller.signal).finally(() => {
          if (request.current === controller) request.current = undefined;
        });
      };
      if (delay > 0) timer.current = setTimeout(start, delay);
      else start();
    },
    [cancel],
  );

  return { run, cancel };
}
