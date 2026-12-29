import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  Eye,
  EyeOff,
  LogOut,
  ExternalLink,
  Languages,
  LockKeyhole,
} from "lucide-react";
import { logoProps } from "../images";
import { b } from "../business";
import "./panel.css";

const Dashboard = lazy(() => import("./Dashboard"));
type Session = typeof import("./session");
export type Translate = (ar: string, en: string) => string;
function Panel() {
  const [english, switchLang] = useState(
    () => localStorage.getItem("panel-language") === "en",
  );
  const t: Translate = (ar, en) => (english ? en : ar);
  const [session, setSession] = useState<Session>();
  const [state, set] = useState<"loading" | "config" | "signedOut" | "allowed">(
    "loading",
  );
  const [notice, message] = useState<"denied" | "error" | "sent" | null>(null);
  const [busy, wait] = useState(false);
  const [visible, show] = useState(false);
  const [email, change] = useState("");
  const [dirty, mark] = useState(false);
  useEffect(() => {
    document.documentElement.dir = english ? "ltr" : "rtl";
    document.documentElement.lang = english ? "en" : "ar";
    localStorage.setItem("panel-language", english ? "en" : "ar");
  }, [english]);
  useEffect(() => {
    let stop: (() => void) | undefined;
    import("./session")
      .then((s) => {
        setSession(s);
        stop = s.observe((status) => {
          if (status === "denied") message("denied");
          const ok = status === "allowed";
          if (!ok) mark(false);
          history.replaceState(null, "", ok ? "/admin/dashboard" : "/admin");
          set(ok ? "allowed" : "signedOut");
        });
      })
      .catch(() => set("config"));
    return () => stop?.();
  }, []);
  async function submit(password?: string) {
    if (!session || busy) return;
    wait(true);
    message(null);
    try {
      if (password === undefined) {
        await session.reset(email.trim());
        message("sent");
      } else await session.login(email.trim(), password);
    } catch {
      message("error");
    } finally {
      wait(false);
    }
  }
  const loading = <p role="status">{t("جارٍ التحميل…", "Loading…")}</p>;
  return (
    <>
      <header>
        <div className="bar">
          <a href="/" target="_blank" rel="noopener noreferrer">
            <img {...logoProps} alt={b.brand} />
            <strong>{b.brand}</strong>
          </a>
          <button onClick={() => switchLang(!english)}>
            <Languages />
            {t("English", "العربية")}
          </button>
          {state === "allowed" && (
            <>
              <a href="/" target="_blank" rel="noopener noreferrer">
                <ExternalLink />
                {t("عرض الموقع", "View site")}
              </a>
              <button
                onClick={() => {
                  if (
                    !dirty ||
                    confirm(
                      t(
                        "تجاهل التعديلات وتسجيل الخروج؟",
                        "Discard edits and sign out?",
                      ),
                    )
                  ) {
                    message(null);
                    show(false);
                    void session?.logout();
                  }
                }}
              >
                <LogOut />
                {t("خروج", "Log out")}
              </button>
            </>
          )}
        </div>
      </header>
      <main>
        {state === "allowed" ? (
          <Suspense fallback={loading}>
            <Dashboard t={t} mark={mark} />
          </Suspense>
        ) : state === "loading" ? (
          loading
        ) : (
          <section className="login surface">
            <div className="icon">
              <LockKeyhole />
            </div>
            <h1>{t("تسجيل الدخول", "Sign in")}</h1>
            <p>{t("لوحة إدارة محتوى الموقع", "Website content manager")}</p>
            {state === "config" ? (
              <p role="alert">
                {t(
                  "تعذّر بدء خدمة الدخول. تحقق من إعدادات الموقع والاتصال.",
                  "Cannot start sign-in. Check the connection and site configuration.",
                )}
              </p>
            ) : null}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit(
                  String(new FormData(e.currentTarget).get("password")),
                );
              }}
            >
              <fieldset disabled={!session}>
                <label>
                  {t("البريد الإلكتروني", "Email")}
                  <input
                    autoComplete="username"
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => change(e.target.value)}
                    required
                  />
                </label>
                <label htmlFor="pass">{t("كلمة المرور", "Password")}</label>
                <div className="password">
                  <input
                    id="pass"
                    type={visible ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    required
                    dir="ltr"
                  />
                  <button
                    type="button"
                    aria-label={
                      visible
                        ? t("إخفاء كلمة المرور", "Hide password")
                        : t("إظهار كلمة المرور", "Show password")
                    }
                    onClick={() => show(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </div>
                {notice && (
                  <p role="status">
                    {notice === "sent"
                      ? t(
                          "إذا كان الحساب موجودًا فستصلك رسالة لإعادة تعيين كلمة المرور.",
                          "If the account exists, a reset email will arrive.",
                        )
                      : notice === "denied"
                        ? t(
                            "تعذّر تأكيد صلاحية الإدارة.",
                            "Admin access could not be verified.",
                          )
                        : t(
                            "تعذّر إكمال الطلب. تأكد من بياناتك واتصالك.",
                            "Check your credentials and connection.",
                          )}
                  </p>
                )}
                <button className="primary" disabled={busy}>
                  {busy ? t("انتظر…", "Please wait…") : t("دخول", "Sign in")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={(e) => {
                    if (
                      e.currentTarget.form
                        ?.querySelector("input")
                        ?.reportValidity()
                    )
                      void submit();
                  }}
                >
                  {t("نسيت كلمة المرور؟", "Forgot password?")}
                </button>
              </fieldset>
            </form>
          </section>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Panel />);
