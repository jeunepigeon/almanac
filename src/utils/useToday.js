// 1.63 — « Aujourd'hui » qui suit l'horloge : recalculé à minuit et au retour au premier plan.
// (Global reste monté : sans ça, après minuit, la veille restait « aujourd'hui » jusqu'au redémarrage.)
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

function startOfToday() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t.getTime();
}

export default function useToday() {
  const [today, setToday] = useState(startOfToday);
  useEffect(() => {
    let timer = null;
    const refresh = () => setToday((prev) => { const t = startOfToday(); return t === prev ? prev : t; });
    const arm = () => {
      if (timer) clearTimeout(timer);
      const next = new Date(); next.setHours(24, 0, 1, 0); // minuit + 1 s
      timer = setTimeout(() => { refresh(); arm(); }, Math.max(1000, next.getTime() - Date.now()));
    };
    arm();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { refresh(); arm(); } });
    return () => { if (timer) clearTimeout(timer); sub.remove(); };
  }, []);
  return today;
}
