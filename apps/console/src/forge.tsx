import { useEffect, useRef, useState, type FormEvent } from "react";
import { Box, Download, Headphones } from "lucide-react";
import store from "./assets/telegram-store.png";
import {
  GlassCard,
  PrimaryButton,
  SecondaryButton,
  TextInput,
} from "./ui/components";

type Ref = { id: string; version: string };
type ProjectType = "physical" | "digital" | "services";
type Settings = Record<string, unknown>;
type Versions = { template: number; module: number | undefined; theme: number };
type Option = {
  coreRef: Ref;
  rendererRef: Ref;
  moduleRef: Ref;
  themeRef: Ref;
  settingsSchemaVersions: Versions;
};
export type Template = {
  templateRef: Ref;
  projectType: ProjectType;
  displayName: string;
  options: Option[];
};
export type Choice = { template: Template; option: Option };
type Selection = {
  templateRef: Ref;
  rendererRef: Ref;
  moduleRefs: Ref[];
  themeRef: Ref;
  settings?: {
    template: Settings;
    modules: Record<string, Settings>;
    theme?: Settings;
  };
};
type Configuration = Selection & {
  settingsSchemaVersions: {
    template: number;
    modules: Record<string, number>;
    theme: number;
  };
  settings: NonNullable<Selection["settings"]>;
};
type Snapshot = {
  revision: number;
  projectType: ProjectType | null;
  configuration: Configuration | null;
};

export function request(path: string, options?: RequestInit) {
  const timeout = AbortSignal.timeout(15000);
  const signal = options?.signal
    ? AbortSignal.any([options.signal, timeout])
    : timeout;
  return fetch(path, {
    ...options,
    signal,
    cache: "no-store",
    credentials: "same-origin",
  });
}

export function useCatalog(enabled: boolean, onExpired: () => void) {
  const [catalog, setCatalog] = useState<Template[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setCatalog(undefined);
    setFailed(false);
    if (!enabled) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await request("/api/console/registry/catalog", {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) return onExpired();
        if (!response.ok) throw new Error("Catalog");
        const result: { templates: Template[] } = await response.json();
        if (!controller.signal.aborted) setCatalog(result.templates);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [enabled, onExpired, attempt]);
  return { catalog, failed, retry: () => setAttempt((value) => value + 1) };
}

const info = {
  physical: {
    Icon: Box,
    description: "برای کالاهای دارای موجودی و نیازمند ارسال.",
  },
  digital: { Icon: Download, description: "برای فروش فایل و محصولات دانلودی." },
  services: {
    Icon: Headphones,
    description: "برای ثبت سفارش و دریافت اطلاعات مورد نیاز خدمت.",
  },
};
const typeNames = {
  physical: "محصولات فیزیکی",
  digital: "محصولات دیجیتال",
  services: "خدمات",
};
const refKey = (ref: Ref) => `${ref.id}@${ref.version}`;
const optionKey = (option: Option) =>
  [option.rendererRef, option.moduleRef, option.themeRef].map(refKey).join("/");
const supported = (versions: Versions) =>
  versions.template === 1 && versions.module === 1 && versions.theme === 1;

export function Templates({
  data,
  onSelect,
}: {
  data: ReturnType<typeof useCatalog>;
  onSelect?: (choice: Choice) => void;
}) {
  if (data.failed)
    return (
      <div role="alert">
        <p>دریافت قالب‌ها انجام نشد.</p>
        <SecondaryButton onClick={data.retry}>دریافت دوباره</SecondaryButton>
      </div>
    );
  if (!data.catalog) return <p role="status">در حال دریافت قالب‌ها…</p>;
  if (!data.catalog.length) return <p>قالب سازگاری در دسترس نیست.</p>;
  return (
    <div className="forge-stack">
      {data.catalog.map((template) => (
        <TemplateCard
          key={refKey(template.templateRef)}
          template={template}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function TemplateCard({
  template,
  onSelect,
}: {
  template: Template;
  onSelect?: (choice: Choice) => void;
}) {
  const options = template.options.filter((option) =>
    supported(option.settingsSchemaVersions),
  );
  const [version, setVersion] = useState("");
  const option =
    options.find((entry) => optionKey(entry) === version) ?? options[0];
  const { Icon, description } = info[template.projectType];
  return (
    <GlassCard className="console-feature home-glass">
      <div className="console-template-intro">
        <Icon aria-hidden="true" />
        <div>
          <h2>{template.displayName}</h2>
          <p>
            {description} تلگرام · نسخهٔ{" "}
            <bdi>{template.templateRef.version}</bdi>
          </p>
        </div>
      </div>
      {option && (
        <details>
          <summary>نسخه‌های سازگار</summary>
          <ul>
            <li>
              هستهٔ فروشگاه · <bdi>{option.coreRef.version}</bdi>
            </li>
            <li>
              نمایشگر تلگرام · <bdi>{option.rendererRef.version}</bdi>
            </li>
            <li>
              ماژول فروشگاه · <bdi>{option.moduleRef.version}</bdi>
            </li>
            <li>
              تم فروشگاه · <bdi>{option.themeRef.version}</bdi>
            </li>
          </ul>
        </details>
      )}
      {onSelect && option && (
        <>
          {options.length > 1 && (
            <label>
              انتخاب مجموعهٔ نسخه‌ها
              <select
                value={optionKey(option)}
                onChange={(event) => setVersion(event.currentTarget.value)}
              >
                {options.map((entry) => (
                  <option key={optionKey(entry)} value={optionKey(entry)}>
                    {optionKey(entry)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <PrimaryButton onClick={() => onSelect({ template, option })}>
            انتخاب {template.displayName}
          </PrimaryButton>
        </>
      )}
      {!option && <p>ویرایشگر سازگار با این نسخه در دسترس نیست.</p>}
    </GlassCard>
  );
}

export function SelectedTemplate({ choice }: { choice: Choice }) {
  return (
    <div className="console-template-intro">
      <img className="home-store-art" src={store} alt="" />
      <div>
        <h2>{choice.template.displayName}</h2>
        <p>
          تلگرام · نسخهٔ <bdi>{choice.template.templateRef.version}</bdi>
        </p>
      </div>
    </div>
  );
}

function references(selection: Selection) {
  return [
    selection.templateRef,
    selection.rendererRef,
    selection.themeRef,
    ...selection.moduleRefs,
  ]
    .map(refKey)
    .join("/");
}

// Registry adds defaults. Compare the submitted fields against the normalized snapshot.
function contains(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected))
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((entry, index) => contains(actual[index], entry))
    );
  if (expected && typeof expected === "object")
    return (
      !!actual &&
      typeof actual === "object" &&
      Object.entries(expected).every(
        ([key, value]) =>
          Object.hasOwn(actual, key) &&
          contains((actual as Settings)[key], value),
      )
    );
  return actual === expected;
}

type Notice = { kind: "error" | "saved"; text: string };
type Submission = { revision: number; selection: Selection };

export function ForgeDraft({
  projectId,
  name,
  csrfToken,
  initialChoice,
  catalog,
  onExpired,
}: {
  projectId: string;
  name: string;
  csrfToken: string;
  initialChoice?: Choice;
  catalog: ReturnType<typeof useCatalog>;
  onExpired: () => void;
}) {
  const endpoint = `/api/console/projects/${encodeURIComponent(projectId)}/draft`;
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [choice, setChoice] = useState(initialChoice);
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [conflict, setConflict] = useState<Snapshot>();
  const [readAttempt, setReadAttempt] = useState(0);
  const [formVersion, setFormVersion] = useState(0);
  const [uncertain, setUncertain] = useState<Submission>();
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const active = new AbortController();
    setNotice(undefined);
    void (async () => {
      try {
        const response = await request(endpoint, { signal: active.signal });
        if (active.signal.aborted) return;
        if (response.status === 401) return onExpired();
        if (response.status === 403 || response.status === 404)
          return setDenied(true);
        if (!response.ok) throw new Error("Draft");
        const result: Snapshot = await response.json();
        if (!active.signal.aborted) setSnapshot(result);
      } catch {
        if (!active.signal.aborted)
          setNotice({ kind: "error", text: "دریافت پیش‌نویس انجام نشد." });
      }
    })();
    return () => {
      active.abort();
      controller.current?.abort();
    };
  }, [endpoint, onExpired, readAttempt]);

  async function readAfterWrite(submission: Submission, signal: AbortSignal) {
    try {
      const response = await request(endpoint, { signal });
      if (signal.aborted) return;
      if (response.status === 401) return onExpired();
      if (response.status === 403 || response.status === 404)
        return setDenied(true);
      if (!response.ok) throw new Error("Draft recovery");
      const current: Snapshot = await response.json();
      if (signal.aborted) return;
      setUncertain(undefined);
      if (current.revision === submission.revision) {
        setNotice({
          kind: "error",
          text: "نسخهٔ ثبت‌شده هنوز تغییر نکرده است. می‌توانید دوباره ذخیره کنید.",
        });
      } else if (
        current.configuration &&
        references(current.configuration) ===
          references(submission.selection) &&
        contains(current.configuration.settings, submission.selection.settings)
      ) {
        setSnapshot(current);
        setFormVersion((value) => value + 1);
        setNotice({
          kind: "saved",
          text: "تنظیمات از نسخهٔ ثبت‌شده بازیابی شد.",
        });
      } else {
        setConflict(current);
        setNotice({
          kind: "error",
          text: "نسخهٔ دیگری ثبت شده است. ورودی شما در پنل باقی مانده است.",
        });
      }
    } catch {
      if (!signal.aborted) {
        setUncertain(submission);
        setNotice({
          kind: "error",
          text: "وضعیت ذخیره مشخص نیست. ابتدا نسخهٔ ثبت‌شده را بررسی کنید.",
        });
      }
    }
  }

  async function write(submission: Submission, checkOnly = false) {
    if (controller.current) return;
    if (
      !checkOnly &&
      snapshot?.configuration &&
      contains(snapshot.configuration.settings, submission.selection.settings)
    ) {
      setNotice({ kind: "saved", text: "تنظیمات ثبت‌شده تغییری نکرده است." });
      return;
    }
    const active = new AbortController();
    controller.current = active;
    const { signal } = active;
    setBusy(true);
    setNotice(undefined);
    try {
      if (checkOnly) return await readAfterWrite(submission, signal);
      const response = await request(endpoint, {
        method: "PUT",
        signal,
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          expectedRevision: submission.revision,
          selection: submission.selection,
        }),
      });
      if (signal.aborted) return;
      if (response.status === 401) return onExpired();
      if (response.status === 404) return setDenied(true);
      if (
        response.status === 403 ||
        response.status === 422 ||
        response.status === 413
      ) {
        const details: { fieldPath?: string } = await response
          .json()
          .catch(() => ({}));
        setNotice({
          kind: "error",
          text:
            response.status === 403
              ? "ذخیره برای این نشست مجاز نیست. ورودی شما در پنل باقی مانده است."
              : `تنظیمات پذیرفته نشد. ${details.fieldPath ?? ""}`,
        });
        return;
      }
      if (!response.ok) return await readAfterWrite(submission, signal);
      const result: Snapshot = await response.json();
      if (signal.aborted) return;
      setSnapshot(result);
      setFormVersion((value) => value + 1);
      setNotice({ kind: "saved", text: "پیش‌نویس ذخیره شد." });
    } catch {
      if (!signal.aborted) await readAfterWrite(submission, signal);
    } finally {
      controller.current = null;
      if (!signal.aborted) setBusy(false);
    }
  }

  if (denied) return <p role="alert">پیش‌نویس در دسترس این حساب نیست.</p>;
  if (!snapshot)
    return notice ? (
      <div role="alert">
        <p>{notice.text}</p>
        <SecondaryButton onClick={() => setReadAttempt((value) => value + 1)}>
          دریافت دوباره
        </SecondaryButton>
      </div>
    ) : (
      <p role="status">در حال دریافت پیش‌نویس…</p>
    );

  const config = snapshot.configuration;
  const selection = config ?? (choice && choiceSelection(choice));
  const type = snapshot.projectType ?? choice?.template.projectType;
  if (!selection || !type)
    return (
      <>
        <p>این پروژه هنوز نوع ندارد. نخستین ذخیره، نوع آن را تثبیت می‌کند.</p>
        <Templates data={catalog} onSelect={setChoice} />
      </>
    );
  const module = selection.moduleRefs[0];
  if (
    !module ||
    (config &&
      !supported({
        template: config.settingsSchemaVersions.template,
        module: config.settingsSchemaVersions.modules[module.id],
        theme: config.settingsSchemaVersions.theme,
      }))
  )
    return (
      <p role="alert">ویرایشگر سازگار با نسخهٔ این پیش‌نویس در دسترس نیست.</p>
    );
  const canRebase =
    conflict?.configuration &&
    references(conflict.configuration) === references(selection);

  return (
    <div className="forge-stack">
      {snapshot.projectType ? (
        <div>
          <h2>{typeNames[snapshot.projectType]}</h2>
          <p>
            نوع تثبیت‌شده · تلگرام · نسخهٔ{" "}
            <bdi>{selection.templateRef.version}</bdi> · پیش‌نویس{" "}
            {snapshot.revision.toLocaleString("fa")}
          </p>
        </div>
      ) : (
        choice && (
          <>
            <SelectedTemplate choice={choice} />
            <p>با نخستین ذخیره، نوع پروژه تثبیت می‌شود.</p>
            {!busy && !conflict && !uncertain && (
              <SecondaryButton
                onClick={() => {
                  setChoice(undefined);
                  setNotice(undefined);
                }}
              >
                انتخاب قالب دیگر
              </SecondaryButton>
            )}
          </>
        )
      )}
      <DraftFields
        key={formVersion}
        type={type}
        module={module.id}
        selection={selection}
        name={name}
        busy={busy}
        blocked={!!conflict || !!uncertain}
        onSubmit={(settings) =>
          void write({
            revision: snapshot.revision,
            selection: { ...selectionRefs(selection), settings },
          })
        }
      />
      {notice && (
        <p role={notice.kind === "saved" ? "status" : "alert"}>{notice.text}</p>
      )}
      {uncertain && (
        <SecondaryButton
          disabled={busy}
          onClick={() => void write(uncertain, true)}
        >
          بررسی نسخهٔ ثبت‌شده
        </SecondaryButton>
      )}
      {conflict && (
        <div className="forge-stack">
          <p>
            نسخهٔ ثبت‌شده: {conflict.revision.toLocaleString("fa")}
            {conflict.projectType && ` · ${typeNames[conflict.projectType]}`}
          </p>
          {canRebase && (
            <SecondaryButton
              onClick={() => {
                setSnapshot(conflict);
                setConflict(undefined);
                setNotice({
                  kind: "error",
                  text: "ورودی شما حفظ شد. ذخیرهٔ دوباره تنظیمات فعلی پنل را جایگزین می‌کند.",
                });
              }}
            >
              حفظ ورودی برای ذخیرهٔ دوباره
            </SecondaryButton>
          )}
          <SecondaryButton
            onClick={() => {
              setSnapshot(conflict);
              setChoice(undefined);
              setConflict(undefined);
              setNotice(undefined);
              setFormVersion((value) => value + 1);
            }}
          >
            جایگزینی ورودی با نسخهٔ ثبت‌شده
          </SecondaryButton>
        </div>
      )}
    </div>
  );
}

function selectionRefs({
  templateRef,
  rendererRef,
  moduleRefs,
  themeRef,
}: Selection) {
  return { templateRef, rendererRef, moduleRefs, themeRef };
}

function choiceSelection({ template, option }: Choice): Selection {
  return {
    templateRef: template.templateRef,
    rendererRef: option.rendererRef,
    moduleRefs: [option.moduleRef],
    themeRef: option.themeRef,
  };
}

const shippingFields = [
  ["address", "نشانی"],
  ["postalCode", "کد پستی"],
  ["phone", "شماره تلفن"],
] as const;
type ServiceField = { key: string; label: string; required: boolean };

function DraftFields({
  type,
  module,
  selection,
  name,
  busy,
  blocked,
  onSubmit,
}: {
  type: ProjectType;
  module: string;
  selection: Selection;
  name: string;
  busy: boolean;
  blocked: boolean;
  onSubmit: (settings: NonNullable<Selection["settings"]>) => void;
}) {
  const template = selection.settings?.template;
  const settings = selection.settings?.modules[module];
  const [fields, setFields] = useState<ServiceField[]>(() =>
    Array.isArray(settings?.requestFields) ? settings.requestFields : [],
  );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || blocked) return;
    const data = new FormData(event.currentTarget);
    const moduleSettings =
      type === "physical"
        ? { shippingFields: data.getAll("shippingFields") }
        : type === "digital"
          ? { deliveryHelpText: String(data.get("deliveryHelpText")) }
          : { requestFields: fields };
    onSubmit({
      template: {
        displayName: String(data.get("displayName")).trim(),
        description: String(data.get("description")),
      },
      modules: { [module]: moduleSettings },
      ...(selection.settings && { theme: selection.settings.theme }),
    });
  }
  const updateField = (index: number, changes: Partial<ServiceField>) =>
    setFields((previous) =>
      previous.map((field, i) =>
        i === index ? { ...field, ...changes } : field,
      ),
    );
  return (
    <form className="forge-stack" onSubmit={submit}>
      <fieldset className="forge-stack" disabled={busy}>
        <TextInput
          label="نام نمایشی فروشگاه"
          name="displayName"
          required
          maxLength={80}
          pattern={"[^<>]*\\S[^<>]*"}
          defaultValue={String(
            template?.displayName ?? Array.from(name).slice(0, 80).join(""),
          )}
        />
        <label>
          توضیحات فروشگاه
          <textarea
            name="description"
            maxLength={500}
            defaultValue={String(template?.description ?? "")}
          />
        </label>
        {type === "physical" && (
          <fieldset>
            <legend>اطلاعات ارسال</legend>
            {shippingFields.map(([key, label]) => (
              <label key={key} className="forge-check">
                <input
                  type="checkbox"
                  name="shippingFields"
                  value={key}
                  defaultChecked={
                    Array.isArray(settings?.shippingFields)
                      ? settings.shippingFields.includes(key)
                      : key !== "phone"
                  }
                />
                {label}
              </label>
            ))}
          </fieldset>
        )}
        {type === "digital" && (
          <label>
            راهنمای دریافت محصول
            <textarea
              name="deliveryHelpText"
              maxLength={500}
              defaultValue={String(settings?.deliveryHelpText ?? "")}
            />
          </label>
        )}
        {type === "services" && (
          <fieldset className="forge-stack">
            <legend>فیلدهای فرم درخواست خدمت</legend>
            {fields.map((field, index) => (
              <fieldset key={index} className="forge-stack">
                <legend>فیلد {(index + 1).toLocaleString("fa")}</legend>
                <TextInput
                  label="شناسهٔ انگلیسی"
                  dir="ltr"
                  required
                  maxLength={32}
                  pattern="[a-z][a-z0-9_]{0,31}"
                  value={field.key}
                  onChange={(event) =>
                    updateField(index, { key: event.currentTarget.value })
                  }
                />
                <TextInput
                  label="عنوان فیلد"
                  required
                  maxLength={80}
                  value={field.label}
                  onChange={(event) =>
                    updateField(index, { label: event.currentTarget.value })
                  }
                />
                <label className="forge-check">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(event) =>
                      updateField(index, {
                        required: event.currentTarget.checked,
                      })
                    }
                  />
                  پاسخ الزامی
                </label>
                <SecondaryButton
                  onClick={() =>
                    setFields((previous) =>
                      previous.filter((_, i) => i !== index),
                    )
                  }
                >
                  حذف فیلد {(index + 1).toLocaleString("fa")}
                </SecondaryButton>
              </fieldset>
            ))}
            <SecondaryButton
              disabled={fields.length >= 12}
              onClick={() =>
                setFields((previous) => [
                  ...previous,
                  { key: "", label: "", required: false },
                ])
              }
            >
              افزودن فیلد
            </SecondaryButton>
          </fieldset>
        )}
      </fieldset>
      <PrimaryButton type="submit" loading={busy} disabled={blocked}>
        ذخیرهٔ پیش‌نویس
      </PrimaryButton>
    </form>
  );
}
