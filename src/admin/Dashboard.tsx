import { useState, useEffect, useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUp,
  FileText,
  GalleryHorizontal,
  History,
  Images,
  Truck,
  Upload,
  Trash2,
  X,
  Check,
  GripVertical,
  Eye,
} from "lucide-react";
import { b } from "../business";
import { delivery, type PhotoId } from "../images";
import {
  initialPhoto,
  valid,
  limits,
  capacities,
  displayPhoto,
  type Content,
  type Photo,
  type Group,
} from "../content";
import type { Translate } from "./main";
import { current, publish, versions, uploads, type Publication } from "./store";
import { upload } from "./upload";

const original = (Object.keys(delivery) as PhotoId[]).map(initialPhoto);
const date = (v: Publication, t: Translate) =>
  v.updatedAt
    .toDate()
    .toLocaleString(t("ar-SA-u-ca-gregory", "en-GB"), {
      dateStyle: "medium",
      timeStyle: "short",
    });
function preview(c: Content, t: Translate) {
  return (
    <div className="sample" dir="rtl">
      <small>{t("معاينة مباشرة", "Live preview")}</small>
      <strong>
        {c.headline}
        <span>{c.subheading}</span>
      </strong>
      <p>{c.description}</p>
    </div>
  );
}
function thumb(p: Photo) {
  const props = displayPhoto(p, "gallery");
  return <img {...props} loading="lazy" sizes="320px" />;
}
export default function Dashboard({
  t,
  mark,
}: {
  t: Translate;
  mark: (v: boolean) => void;
}) {
  const [saved, save] = useState<Publication>();
  const [draft, edit] = useState<Content>();
  const [tab, select] = useState<Group | "copy">("copy");
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  const [progress, update] = useState("");
  const [dialog, show] = useState<"preview" | "history" | "library">();
  const [past, history] = useState<Publication[]>([]);
  const [extra, library] = useState<Photo[]>([]);
  const modal = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<number>(-1);
  const drag = useRef<number | null>(null);
  const dirty =
    !!draft && JSON.stringify(saved?.content) !== JSON.stringify(draft);
  useEffect(() => {
    mark(dirty);
  }, [dirty, mark]);
  useEffect(() => {
    if (!dirty) return;
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  useEffect(() => {
    let live = true;
    current()
      .then((p) => {
        if (live) {
          save(p);
          edit(p.content);
        }
      })
      .catch(() => {
        if (live) notify("error");
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (dialog) modal.current?.showModal();
  }, [dialog]);
  if (!saved || !draft)
    return message ? (
      <p role="alert">
        {t(
          "تعذّر تحميل المحتوى. تحقق من الاتصال والصلاحية.",
          "Check connection and permissions.",
        )}{" "}
        <button onClick={() => location.reload()}>
          {t("إعادة المحاولة", "Retry")}
        </button>
      </p>
    ) : (
      <p role="status">{t("جارٍ تحميل المحتوى…", "Loading content…")}</p>
    );

  const c = draft,
    version = saved.version;
  const labels = {
    copy: t("النصوص", "Text"),
    slider: t("العارض", "Slider"),
    services: t("الخدمات", "Services"),
    gallery: t("المعرض", "Gallery"),
  };
  const texts = {
    headline: t("العنوان الرئيسي", "Headline"),
    subheading: t("العنوان الفرعي", "Subheading"),
    description: t("الوصف الافتتاحي", "Introduction"),
  };
  const tabs = {
    copy: FileText,
    slider: GalleryHorizontal,
    services: Truck,
    gallery: Images,
  };
  const group = tab === "copy" ? "slider" : tab;
  const list = c[group];
  const fixed = group === "services";
  const canAdd = !fixed && list.length < capacities[group];
  const all = Array.from(
    new Map(
      [...original, ...extra, ...c.slider, ...c.gallery, ...c.services].map(
        (p) => [p.url, p],
      ),
    ).values(),
  );
  function change(next: Content) {
    edit(next);
    notify("");
  }
  function move(i: number, j: number) {
    if (fixed || i === j || j < 0 || j >= list.length) return;
    const next = list.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    change({ ...c, [group]: next });
  }
  function apply(items: Photo[]) {
    const next = list.slice();
    let duplicate = false;
    for (const photo of items) {
      if (
        !fixed &&
        next.some((v, i) => v.url === photo.url && i !== target.current)
      ) {
        duplicate = true;
        continue;
      }
      if (target.current === -1) {
        if (next.length < capacities[group]) next.push(photo);
      } else next[target.current] = photo;
    }
    change({ ...c, [group]: next });
    if (duplicate)
      notify(t("الصورة موجودة هنا بالفعل.", "This photo is already here."));
  }
  async function choose(i: number, source: "upload" | "library") {
    target.current = i;
    if (source === "upload") {
      input.current!.multiple = i < 0 && group === "gallery";
      input.current!.click();
      return;
    }
    wait(true);
    try {
      library(await uploads());
      show("library");
    } catch {
      notify(t("تعذّر تحميل المكتبة.", "Could not load library."));
    } finally {
      wait(false);
    }
  }
  async function send(files: File[]) {
    if (!files.length) return;
    if (
      files.length > (target.current < 0 ? capacities[group] - list.length : 1)
    ) {
      notify(
        t(
          "الصور تتجاوز العدد المتاح.",
          "Too many photos for the available slots.",
        ),
      );
      return;
    }
    wait(true);
    notify("");
    const result: Photo[] = [];
    try {
      for (const [i, file] of files.entries()) {
        const onProgress = (n: number) =>
          update(i + 1 + " / " + files.length + " · " + n + "%");
        onProgress(0);
        result.push(await upload(file, onProgress));
      }
      apply(result);
    } catch (e) {
      const reason = (e as Error).message;
      notify(
        reason === "format"
          ? t(
              "اختر صورة JPG أو PNG أو WebP بحد أقصى 10 ميغابايت.",
              "Choose JPG, PNG or WebP up to 10 MB.",
            )
          : reason === "429"
            ? t(
                "انتظر دقيقة قبل الرفع مجددًا.",
                "Please wait a minute before retrying.",
              )
            : t(
                "تعذّر الرفع. تحقق من الاتصال وإعدادات الرفع. الصور المكتملة محفوظة في المكتبة.",
                "Upload failed. Check connection and setup. Completed uploads remain in the library.",
              ),
      );
    } finally {
      wait(false);
      update("");
    }
  }
  function chooser(i = -1) {
    return (
      <div className="tools">
        <button onClick={() => choose(i, "upload")}>
          <Upload />
          {i < 0 ? t("رفع صور", "Upload") : t("استبدال", "Replace")}
        </button>
        <button onClick={() => choose(i, "library")}>
          <Images />
          {t("المكتبة", "Library")}
        </button>
      </div>
    );
  }
  async function recover() {
    wait(true);
    try {
      history(await versions());
      show("history");
    } catch {
      notify(t("تعذّر تحميل النسخ السابقة.", "Cannot load history."));
    } finally {
      wait(false);
    }
  }
  async function commit() {
    if (
      !valid(c) ||
      !confirm(
        t(
          "نشر التغييرات على الموقع الآن؟",
          "Publish these changes to the website now?",
        ),
      )
    )
      return;
    modal.current?.close();
    wait(true);
    try {
      await publish(version, c);
      const page = await current();
      save(page);
      edit(page.content);
      notify(t("تم النشر بنجاح.", "Changes published."));
    } catch (e) {
      notify(
        (e as Error).message === "conflict"
          ? t(
              "تم نشر نسخة أحدث. انسخ تعديلاتك ثم أعد تحميل الصفحة.",
              "A newer version exists. Copy your changes and reload.",
            )
          : t(
              "تعذّر تأكيد النشر. تحقق من الموقع والاتصال.",
              "Could not confirm publication. Check the site and connection.",
            ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="top">
        <div>
          <h1>{t("إدارة المحتوى", "Manage content")}</h1>
          <p>
            {t("آخر تحديث", "Last updated")} · {date(saved, t)}
          </p>
        </div>
        <button disabled={busy} onClick={recover}>
          <History />
          {t("نسخ سابقة", "History")}
        </button>
      </div>
      <fieldset disabled={busy}>
        <nav>
          {(Object.keys(tabs) as Array<keyof typeof tabs>).map((k) => {
            const Icon = tabs[k];
            return (
              <button
                key={k}
                aria-pressed={tab === k}
                onClick={() => {
                  select(k);
                  notify("");
                }}
              >
                <Icon />
                {labels[k]}
              </button>
            );
          })}
        </nav>
        {tab === "copy" ? (
          <section className="surface editor">
            <div>
              {(Object.keys(limits) as Array<keyof typeof limits>).map((k) => {
                const Field = k === "description" ? "textarea" : "input";
                return (
                  <label key={k}>
                    <span>
                      {texts[k]}
                      <small dir="ltr">
                        {c[k].length} / {limits[k]}
                      </small>
                    </span>
                    <Field
                      dir="rtl"
                      value={c[k]}
                      maxLength={limits[k]}
                      required
                      aria-invalid={!c[k].trim()}
                      onChange={(e) => change({ ...c, [k]: e.target.value })}
                    />
                  </label>
                );
              })}
            </div>
            {preview(c, t)}
          </section>
        ) : (
          <>
            <section className="surface top">
              <div>
                <h2>
                  {labels[group]} ·{" "}
                  <bdi dir="ltr">
                    {list.length}
                    {!fixed && " / " + capacities[group]}
                  </bdi>
                </h2>
                <p>
                  {t("صور فقط حتى 10 ميغابايت", "Images up to 10 MB")} · JPG /
                  PNG / WebP
                </p>
              </div>
              {canAdd && chooser()}
            </section>
            <input
              ref={input}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                void send(files);
              }}
            />
            <div className="cards">
              {list.map((p, i) => (
                <article
                  key={group + i}
                  className="surface"
                  draggable={!fixed && !busy}
                  onDragStart={(e) => {
                    drag.current = i;
                    e.dataTransfer.setData("text/plain", String(i));
                  }}
                  onDragEnd={() => {
                    drag.current = null;
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (drag.current !== null) move(drag.current, i);
                    drag.current = null;
                  }}
                >
                  <h3>
                    {!fixed && <GripVertical />}
                    {fixed
                      ? b.services[i][0]
                      : i === 0 && group === "slider"
                        ? t("الصورة الأولى", "First slide")
                        : t("صورة ", "Photo ") + (i + 1)}
                  </h3>
                  {thumb(p)}
                  <label>
                    <span>
                      {t("وصف الصورة", "Alternative text")}
                      <small dir="ltr">{p.alt.length} / 160</small>
                    </span>
                    <input
                      dir="auto"
                      value={p.alt}
                      maxLength={160}
                      aria-invalid={!p.alt.trim()}
                      onChange={(e) =>
                        change({
                          ...c,
                          [group]: list.map((v, j) =>
                            j === i ? { ...v, alt: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </label>
                  {chooser(i)}
                  {!fixed && (
                    <div className="tools sort">
                      <button
                        aria-label={t("للأعلى", "Move up")}
                        disabled={i === 0}
                        onClick={() => move(i, i - 1)}
                      >
                        <ArrowUp />
                      </button>
                      <button
                        aria-label={t("للأسفل", "Move down")}
                        disabled={i === list.length - 1}
                        onClick={() => move(i, i + 1)}
                      >
                        <ArrowDown />
                      </button>
                      {group === "slider" && (
                        <button disabled={i === 0} onClick={() => move(i, 0)}>
                          <ChevronsUp />
                          {t("الأولى", "First")}
                        </button>
                      )}
                      <button
                        aria-label={t("إزالة الصورة", "Remove image")}
                        disabled={list.length === 1}
                        onClick={() => {
                          if (
                            confirm(
                              t(
                                "إزالة الصورة من هذا القسم فقط؟",
                                "Remove this photo from this section only?",
                              ),
                            )
                          )
                            change({
                              ...c,
                              [group]: list.filter((_, j) => j !== i),
                            });
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </fieldset>
      <footer>
        <div className="bar">
          <span role="status">
            {busy
              ? progress || t("جارٍ التنفيذ…", "Working…")
              : message ||
                (!valid(c)
                  ? t("أكمل الحقول المطلوبة.", "Complete required fields.")
                  : dirty
                    ? t("تعديلات غير منشورة", "Unpublished changes")
                    : t("المحتوى منشور", "Published"))}
          </span>
          <button
            disabled={busy || !dirty}
            onClick={() => change(saved.content)}
          >
            {t("إلغاء", "Cancel")}
          </button>
          <button
            disabled={busy}
            className="primary"
            onClick={() => show("preview")}
          >
            <Eye />
            {t("معاينة ونشر", "Preview & publish")}
          </button>
        </div>
      </footer>
      <dialog ref={modal} onClose={() => show(undefined)}>
        <div className="top">
          <h2>
            {dialog === "preview"
              ? t("معاينة التغييرات", "Preview changes")
              : dialog === "history"
                ? t("نسخ سابقة", "History")
                : t("مكتبة الصور", "Photo library")}
          </h2>
          <button
            aria-label={t("إغلاق", "Close")}
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        {dialog === "library" && (
          <div className="grid">
            {all.map((p) => (
              <button
                key={p.url}
                onClick={() => {
                  apply([p]);
                  modal.current?.close();
                }}
              >
                {thumb(p)}
              </button>
            ))}
          </div>
        )}
        {dialog === "history" &&
          (!past.length ? (
            <p>{t("لا توجد نسخ سابقة بعد.", "No previous versions yet.")}</p>
          ) : (
            past.map((v) => (
              <div className="version" key={v.version}>
                <strong>{v.content.headline}</strong>
                <p>{date(v, t)}</p>
                <button
                  onClick={() => {
                    if (
                      !dirty ||
                      confirm(
                        t(
                          "استبدال المسودة بهذه النسخة؟",
                          "Replace draft with this version?",
                        ),
                      )
                    ) {
                      change(v.content);
                      modal.current?.close();
                      notify(
                        t(
                          "تمت الاستعادة للمعاينة. انشر لتأكيد التغيير.",
                          "Restored to draft. Publish to confirm.",
                        ),
                      );
                    }
                  }}
                >
                  {t("استعادة", "Restore")}
                </button>
              </div>
            ))
          ))}
        {dialog === "preview" && (
          <>
            {preview(c, t)}
            {(["slider", "services", "gallery"] as Group[]).map((k) => (
              <section key={k}>
                <h3>{labels[k]}</h3>
                <div className="grid">
                  {c[k].map((p, i) => (
                    <figure key={i}>
                      {thumb(p)}
                      <figcaption>
                        {k === "services" ? b.services[i][0] : p.alt}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            ))}
            <button
              className="primary publish"
              disabled={!valid(c) || !dirty || busy}
              onClick={commit}
            >
              <Check />
              {t("نشر التغييرات", "Publish changes")}
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
