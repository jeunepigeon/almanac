import { useEffect, useState, useRef } from 'react';
import { Text } from 'react-native';
import { formatDurationSince, formatDurationShort, getTickInterval } from '../utils/duration';

export default function LiveCounter({ timestamp, style, court = false, ...textProps }) {
  const fmt = court ? formatDurationShort : formatDurationSince;
  // On initialise depuis le timestamp courant, et le useEffect se déclenche
  // dès que timestamp change ce qui force le recalcul immédiat.
  const [text, setText] = useState(() => fmt(timestamp));
  const intervalRef = useRef(null);

  useEffect(() => {
    // Calcul immédiat au mount ou au changement de timestamp
    setText(fmt(timestamp));

    if (intervalRef.current) {
      clearTimeout(intervalRef.current);
      intervalRef.current = null;
    }

    if (!timestamp) {
      return;
    }

    function tick() {
      const t = fmt(timestamp);
      setText((prev) => (prev === t ? prev : t));
      intervalRef.current = setTimeout(tick, getTickInterval(timestamp, Date.now(), court));
    }

    intervalRef.current = setTimeout(tick, getTickInterval(timestamp, Date.now(), court));

    return () => {
      if (intervalRef.current) {
        clearTimeout(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [timestamp, court]);

  return <Text style={style} {...textProps}>{text}</Text>;
}
