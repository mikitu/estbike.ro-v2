type Recaptcha = { ready(callback: () => void): void; execute(key: string, options: { action: string }): Promise<string> };
let loading: Promise<Recaptcha> | undefined;

function loadCaptcha(key: string) {
  if (loading) return loading;
  loading = new Promise<Recaptcha>((resolve, reject) => {
    const script = document.createElement("script");
    const timer = window.setTimeout(fail, 10000);
    function fail() {
      window.clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(new Error("Verificarea de securitate nu este disponibilă. Încearcă din nou."));
    }
    script.src = "https://www.google.com/recaptcha/api.js?render=" + encodeURIComponent(key);
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      const api = (window as Window & { grecaptcha?: Recaptcha }).grecaptcha;
      if (!api) { fail(); return; }
      api.ready(() => { window.clearTimeout(timer); resolve(api); });
    };
    document.head.append(script);
  });
  return loading;
}

export async function bookingCaptcha(key: string, action = "service_request_submit") {
  if (!key) throw new Error("Verificarea de securitate nu este configurată.");
  const captcha = await loadCaptcha(key);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      captcha.execute(key, { action }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Verificarea de securitate a expirat. Încearcă din nou.")), 10000);
      }),
    ]);
  } finally { clearTimeout(timer); }
}
