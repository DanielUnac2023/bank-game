import { useEffect, useState } from 'react';

export function useNotice() {
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const toast = notice && (
    <div className={notice.ok ? 'toast ok' : 'toast'} role="alert">
      {notice.text}
    </div>
  );

  return [toast, (ok, text) => setNotice({ ok, text })];
}
