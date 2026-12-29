import { useEffect, useRef, useState } from "react";
import {
  Phone,
  MapPin,
  Menu,
  X,
  Clock3,
  MessagesSquare,
  ShieldCheck,
  Route,
  Mail,
  ArrowUpLeft,
  Truck,
  CarFront,
  TriangleAlert,
  Wrench,
  Car,
  TruckElectric,
  Waypoints,
  CarTaxiFront,
} from "lucide-react";
import { b } from "./business";
import { HeroCarousel } from "./HeroCarousel";
import { initial, displayPhoto, type Content } from "./content";
import { useHomepage } from "./useHomepage";
import { logoProps } from "./images";
import { Company, Coverage } from "./Company";
import { Gallery } from "./Gallery";

function WhatsApp() {
  return (
    <svg
      aria-hidden="true"
      width="25"
      height="25"
      viewBox="0 0 24 24"
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M12 1a11 11 0 0 0-9.55 16.46L1 23l5.7-1.48A11 11 0 1 0 12 1m0 2a9 9 0 1 1-4.98 16.5l-3.18.84.86-3.15A9 9 0 0 1 12 3"
      />
      <path d="M8 6.9q.9-.3 1.2.4l1 2.3c.25.6-.65 1.35-1 1.8q1.2 2.4 3.95 3.45l1.25-1.5q.2-.25.65-.05l2.4 1.15c.65.35.12 2.1-.75 2.65-2.9 1.95-9.8-3.1-10.15-7.1Q6.4 8 8 6.9" />
    </svg>
  );
}
const links = [
  ["home", "الرئيسية"],
  ["services", "خدماتنا"],
  ["coverage", "مناطق الخدمة"],
  ["location", "موقعنا"],
  ["contact", "اتصل بنا"],
];
function Header() {
  const [open, set] = useState(false);
  const [active, select] = useState("home");
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>(
        links.map(([id]) => "#" + id).join(","),
      ),
    );
    function scroll() {
      header.current?.toggleAttribute("data-scrolled", window.scrollY > 4);
      select(
        sections.filter((e) => e.getBoundingClientRect().top < 150).at(-1)
          ?.id || "home",
      );
    }
    scroll();
    window.addEventListener("scroll", scroll);
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  return (
    <header
      ref={header}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          set(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
    >
      <div className="wrap flex items-center justify-between">
        <a href="#home" onClick={() => set(false)}>
          <span className="brand">
            <img {...logoProps} className="logo" alt="" />
            <span>{b.brand}</span>
          </span>
        </a>
        <button
          className="toggle"
          ref={toggle}
          onClick={() => set(!open)}
          aria-expanded={open}
          aria-controls="menu"
          aria-label="القائمة الرئيسية"
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav id="menu" className={open ? "open" : ""}>
          {links.map(([id, label]) => (
            <a
              key={id}
              aria-current={active === id ? "location" : undefined}
              href={"#" + id}
              onClick={() => set(false)}
            >
              {label}
            </a>
          ))}
        </nav>
        <a
          className="shortcut"
          href={b.tel}
          aria-label={"اتصل الآن " + b.phone}
        >
          <Phone size={19} fill="currentColor" />
          <bdi dir="ltr">{b.phone}</bdi>
        </a>
      </div>
    </header>
  );
}
function Actions({ dock = false, coverage = false }) {
  return (
    <div className={dock ? "dock" : "actions"}>
      <a
        className="btn call"
        href={b.tel}
        aria-label={
          coverage ? b.introduction.call + " " + b.phone : "اتصل الآن"
        }
      >
        <Phone size={22} fill="currentColor" />
        {coverage ? <bdi dir="ltr">{b.phone}</bdi> : <span>اتصل الآن</span>}
      </a>
      <a className="btn chat" href={b.chat} aria-label="تواصل عبر واتساب">
        <WhatsApp />
        <span>{dock ? "واتساب" : "تواصل عبر واتساب"}</span>
      </a>
    </div>
  );
}
function Hero({ content }: { content: Content }) {
  return (
    <section id="home">
      <div className="wrap">
        <div className="copy">
          <div className="status">متاحون لخدمتكم على مدار الساعة</div>
          <div className="heading">
            <img className="seal" {...logoProps} alt={b.brand} />
            <h1
              style={
                content.headline === initial.headline &&
                content.subheading === initial.subheading
                  ? undefined
                  : {
                      whiteSpace: "normal",
                      overflowWrap: "anywhere",
                      minWidth: 0,
                    }
              }
            >
              {content.headline}
              <br />
              <span>{content.subheading}</span>
            </h1>
          </div>
          <p
            style={
              content.description === initial.description
                ? undefined
                : { whiteSpace: "pre-line", overflowWrap: "anywhere" }
            }
          >
            {content.description}
          </p>
          <Actions />
          <div className="facts">
            <a href={b.tel}>
              <Phone size={17} />
              <bdi dir="ltr">{b.phone}</bdi>
            </a>
            <a href="#location">
              <MapPin size={19} />
              {b.area}
            </a>
          </div>
        </div>
        <HeroCarousel
          photos={content.slider}
          key={JSON.stringify(content.slider)}
        />
      </div>
    </section>
  );
}
const icons = [
  Truck,
  CarFront,
  TruckElectric,
  Route,
  TriangleAlert,
  Car,
  CarTaxiFront,
  Wrench,
];
const benefits = [
  [Clock3, "خدمة على مدار 24 ساعة", "متاحون لخدمتكم طوال اليوم."],
  [
    Waypoints,
    "خدمة داخل جدة وخارجها",
    "نقل السيارات داخل المدينة وبين مدن المملكة.",
  ],
  [ShieldCheck, "العناية بسيارتك", "الاهتمام بالمركبة أثناء التحميل والنقل."],
  [MessagesSquare, "سهولة التواصل", "تواصل مباشر عبر الاتصال أو واتساب."],
] as const;
function followLight(event: React.PointerEvent<HTMLElement>) {
  if (
    event.pointerType !== "mouse" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const card = event.currentTarget;
  const { left, top } = card.getBoundingClientRect();
  card.style.setProperty("--light-x", event.clientX - left + "px");
  card.style.setProperty("--light-y", event.clientY - top + "px");
}

function Services({ content }: { content: Content }) {
  return (
    <section id="services" className="wrap blockspace">
      <h2>خدماتنا</h2>
      <p>نوفر خدمات سحب ونقل السيارات داخل جدة وخارجها على مدار الساعة.</p>
      <div className="cards grid">
        {b.services.map(([name, text], i) => {
          const Icon = icons[i];
          return (
            <article key={name} onPointerMove={followLight}>
              <div className="thumb">
                <img
                  loading="lazy"
                  {...displayPhoto(content.services[i], "card")}
                />
              </div>
              <div className="service-detail">
                <i>
                  <Icon />
                </i>
                <h3>{name}</h3>
                <p>{text}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
function Benefits() {
  return (
    <section className="night blockspace">
      <div className="wrap">
        <h2>لماذا تختارنا؟</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {benefits.map(([Icon, title, text]) => (
            <div key={title}>
              <Icon size={34} />
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
const contacts = [
  [Phone, "رقم الهاتف", b.phone, b.tel],
  [WhatsApp, "واتساب", b.phone, b.chat],
  [Mail, "البريد الإلكتروني", b.email, b.mail],
  [MapPin, "الموقع", b.address, b.map],
  [Clock3, "ساعات العمل", b.hours, null],
] as const;
function Location() {
  const [failed, set] = useState(false);
  const [visible, show] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.IntersectionObserver) {
      show(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          show(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(map.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="wrap grid md:grid-cols-2 gap-10 blockspace">
      <div id="location">
        <h2>موقعنا</h2>
        <p>{b.address}</p>
        <div ref={map} className="mapbox">
          {failed ? (
            <p>تعذّر تحميل الخريطة. افتح الموقع عبر الرابط أدناه.</p>
          ) : (
            visible && (
              <iframe
                loading="lazy"
                src={b.embed}
                title={"خريطة " + b.area}
                onError={() => set(true)}
                allowFullScreen
              />
            )
          )}
        </div>
        <a href={b.map} target="_blank" rel="noreferrer" className="maplink">
          عرض الموقع على خرائط جوجل <ArrowUpLeft size={20} />
        </a>
      </div>
      <div id="contact">
        <h2>تواصل معنا</h2>
        {contacts.map(([Icon, label, value, href], i) => (
          <div key={label} className="row">
            <Icon />
            <div>
              <small>{label}</small>
              {href ? (
                <a href={href}>
                  <bdi dir={i < 3 ? "ltr" : "rtl"}>{value}</bdi>
                </a>
              ) : (
                value
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
function Footer() {
  return (
    <footer className="night">
      <div className="wrap">
        <div className="brand">
          <img loading="lazy" {...logoProps} className="logo" alt="" />
          <span>{b.brand}</span>
        </div>
        <p>خدمات سحب ونقل السيارات داخل جدة وخارجها.</p>
        <div className="flex flex-wrap gap-5 my-6">
          {contacts.slice(0, 4).map(([, label, value, href], i) => (
            <a key={label} href={href!}>
              <bdi dir={i === 0 || i === 2 ? "ltr" : "rtl"}>
                {i === 1 ? label : value}
              </bdi>
            </a>
          ))}
        </div>
        <small>
          © {new Date().getFullYear()} {b.brand} · جميع الحقوق محفوظة
        </small>
      </div>
    </footer>
  );
}
export function App() {
  const content = useHomepage();
  useEffect(() => {
    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      navigator.hardwareConcurrency < 3
    )
      return;
    let clean: (() => void) | undefined,
      disposed = false;
    import("./animate")
      .then((m) => {
        if (!disposed) clean = m.start();
      })
      .catch(() => {});
    return () => {
      disposed = true;
      clean?.();
    };
  }, []);
  return (
    <>
      <Header />
      <main>
        <Hero content={content} />
        <Company />
        <Coverage>
          <div className="area-call">
            <h3>{b.introduction.call}</h3>
            <Actions coverage />
          </div>
        </Coverage>
        <Services content={content} />
        <Gallery
          photos={content.gallery}
          key={JSON.stringify(content.gallery)}
        />
        <Benefits />
        <Location />
      </main>
      <Footer />
      <Actions dock />
    </>
  );
}
