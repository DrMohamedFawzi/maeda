"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export function useNow(everyMs = 10_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), everyMs); return () => clearInterval(t); }, [everyMs]);
  return now;
}

/** المتصفح لا يسمح بالصوت قبل نقرة من المستخدم، لذلك يبدأ مغلقًا بزر واضح. */
export function useChime() {
  const audio = useRef<AudioContext | null>(null);
  const [on, setOn] = useState(false);
  const ring = useCallback(() => {
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") return;
    [0, 0.18, 0.36].forEach((delay, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + delay;
      osc.frequency.value = [784, 988, 1175][i]!;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at); osc.stop(at + 0.4);
    });
  }, []);
  const toggle = useCallback(async () => {
    if (on) { await audio.current?.suspend(); setOn(false); return; }
    audio.current ??= new AudioContext();
    await audio.current.resume();
    setOn(true); ring();
  }, [on, ring]);
  return { on, toggle, ring };
}

/** يرن عند ظهور معرّف لم يكن في القائمة السابقة. */
export function useArrival(ids: string[] | undefined, ring: () => void) {
  const known = useRef<Set<string> | null>(null);
  const key = ids?.join();
  useEffect(() => {
    if (key === undefined) return;
    const list = key ? key.split(",") : [];
    if (known.current && list.some((id) => !known.current!.has(id))) ring();
    known.current = new Set([...(known.current ?? []), ...list]);
  }, [key, ring]);
}

/** يبقي شاشة المطبخ مضاءة ويستعيد القفل بعد العودة للتبويب. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const ask = async () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      try { lock = await navigator.wakeLock.request("screen"); } catch { /* البطارية منخفضة أو المتصفح رفض */ }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => { document.removeEventListener("visibilitychange", ask); void lock?.release(); };
  }, []);
}
