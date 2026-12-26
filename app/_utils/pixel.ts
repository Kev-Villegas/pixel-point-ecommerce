export const fbq = (...args: any[]) => {
  if (typeof window !== "undefined" && (window as any).fbq) {
    (window as any).fbq(...args);
  }
};

/**
 * Como fbq, pero espera a que cargue el píxel. Hace falta para eventos que se
 * disparan al abrir la página. Devuelve una función que cancela la espera.
 */
export const fbqWhenReady = (...args: any[]) => {
  let attempts = 0;
  const send = () => {
    if (!(window as any).fbq) return false;
    fbq(...args);
    return true;
  };
  if (send()) return () => {};
  const timer = setInterval(() => {
    if (send() || ++attempts >= 100) clearInterval(timer);
  }, 100);
  return () => clearInterval(timer);
};
