import { Bell, House, LayoutGrid, Folder, Plus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Badge,
  BottomNavigation,
  BottomSheet,
  Checkbox,
  EmptyState,
  ErrorState,
  GlassCard,
  GlassPanel,
  Header,
  IconButton,
  Modal,
  PrimaryButton,
  ProgressIndicator,
  Radio,
  SearchInput,
  SecondaryButton,
  Select,
  Skeleton,
  Switch,
  Tabs,
  TextInput,
  Toast,
} from "./ui/components";
import "./design-system.css";

const palettes = [
  { id: "telegram", label: "تلگرام", name: "Carbon Blue" },
  { id: "web", label: "مرورگر وب", name: "Pure Carbon" },
  { id: "bale", label: "بله", name: "Carbon Teal" },
  { id: "rubika", label: "روبیکا", name: "Nexus Violet" },
  { id: "eitaa", label: "ایتا", name: "Carbon Copper" },
] as const;
const themes = [
  { id: "auto", label: "خودکار" },
  { id: "light", label: "روز" },
  { id: "dark", label: "شب" },
] as const;
const navigation = [
  { id: "home", label: "خانه", icon: <House aria-hidden="true" /> },
  {
    id: "templates",
    label: "قالب‌ها",
    icon: <LayoutGrid aria-hidden="true" />,
  },
  { id: "create", label: "ساخت", icon: <Plus aria-hidden="true" /> },
  { id: "projects", label: "پروژه‌ها", icon: <Folder aria-hidden="true" /> },
  { id: "account", label: "حساب", icon: <UserRound aria-hidden="true" /> },
];
const tabs = [
  { id: "preview", label: "پیش‌نمایش", content: "نمایش نمونهٔ انتخاب‌شده" },
  { id: "details", label: "جزئیات", content: "جزئیات نمونه در آزمایشگاه" },
  { id: "locked", label: "غیرفعال", content: "", disabled: true },
];

export function DesignSystem() {
  const [theme, setTheme] = useState<(typeof themes)[number]["id"]>("auto");
  const [palette, setPalette] =
    useState<(typeof palettes)[number]["id"]>("telegram");
  const [selected, setSelected] = useState(false);
  const [title, setTitle] = useState("");
  const [tab, setTab] = useState("preview");
  const [overlay, setOverlay] = useState<"modal" | "sheet" | null>(null);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState(40);
  const [failed, setFailed] = useState(true);
  const [nav, setNav] = useState(() => window.location.hash.slice(1) || "home");
  useEffect(() => {
    const syncNavigation = () =>
      setNav(window.location.hash.slice(1) || "home");
    window.addEventListener("hashchange", syncNavigation);
    return () => window.removeEventListener("hashchange", syncNavigation);
  }, []);
  const close = () => setOverlay(null);

  return (
    <main className="ds" dir="rtl" data-theme={theme} data-palette={palette}>
      <div className="ds-layout">
        <Header>
          <span className="ds-brand" lang="en" dir="ltr">
            SEPHERIX
          </span>
          <h1>آزمایشگاه سیستم طراحی</h1>
          <p>
            <bdi lang="en">Premium Floating Glass</bdi>
          </p>
        </Header>
        <GlassPanel className="ds-stack" aria-labelledby="appearance">
          <h2 id="appearance">تنظیم نمایش</h2>
          <fieldset>
            <legend>حالت نمایش</legend>
            <div className="ds-row">
              {themes.map((option) => (
                <Radio
                  key={option.id}
                  name="theme"
                  checked={theme === option.id}
                  onChange={() => setTheme(option.id)}
                  label={option.label}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>پالت پلتفرم</legend>
            <div className="ds-row">
              {palettes.map((option) => (
                <div
                  className="ds-palette"
                  data-palette={option.id}
                  key={option.id}
                >
                  <Radio
                    name="palette"
                    checked={palette === option.id}
                    onChange={() => setPalette(option.id)}
                    label={
                      <>
                        <span>
                          {option.label}
                          <br />
                          <bdi lang="en">{option.name}</bdi>
                        </span>
                        <span className="ds-swatch" aria-hidden="true" />
                      </>
                    }
                  />
                </div>
              ))}
            </div>
          </fieldset>
        </GlassPanel>

        <div className="ds-lab-grid">
          <GlassPanel
            id="home"
            tabIndex={-1}
            className="ds-stack"
            aria-labelledby="buttons"
          >
            <h2 id="buttons">دکمه‌ها و سطوح</h2>
            <GlassCard className="ds-stack">
              <h3>کارت شیشه‌ای</h3>
              <div className="ds-row">
                <Badge>آمادهٔ پیش‌نمایش</Badge>
              </div>
              <div className="ds-row">
                <PrimaryButton onClick={() => setMessage("نمونه ذخیره شد.")}>
                  ذخیرهٔ نمونه
                </PrimaryButton>
                <SecondaryButton
                  aria-pressed={selected}
                  onClick={() => setSelected((value) => !value)}
                >
                  انتخاب نمونه
                </SecondaryButton>
                <IconButton
                  aria-label="نمایش اعلان"
                  onClick={() => setMessage("اعلان آزمایشی")}
                >
                  <Bell aria-hidden="true" />
                </IconButton>
                <SecondaryButton disabled>غیرفعال</SecondaryButton>
                <PrimaryButton loading>در حال ذخیره</PrimaryButton>
              </div>
              <Toast message={message} onDismiss={() => setMessage("")} />
            </GlassCard>
          </GlassPanel>
          <GlassPanel
            id="create"
            tabIndex={-1}
            className="ds-stack"
            aria-labelledby="fields"
          >
            <h2 id="fields">ورودی‌ها</h2>
            <TextInput
              label="نام پروژه"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              error={title.trim() ? undefined : "نام پروژه را وارد کنید."}
            />
            <SearchInput label="جست‌وجو" placeholder="نام قالب" />
            <Select label="نوع پروژه" defaultValue="store">
              <option value="store">فروشگاه</option>
              <option value="service">خدمات</option>
            </Select>
            <div className="ds-row">
              <Checkbox label="نمایش پیش‌نمایش" defaultChecked />
              <Switch label="اعلان‌ها" />
              <Checkbox label="فقط خواندنی" disabled />
            </div>
            <fieldset>
              <legend>چیدمان</legend>
              <div className="ds-row">
                <Radio name="layout" label="فهرست" defaultChecked />
                <Radio name="layout" label="شبکه" />
              </div>
            </fieldset>
          </GlassPanel>
          <GlassPanel
            id="templates"
            tabIndex={-1}
            className="ds-stack"
            aria-labelledby="navigation"
          >
            <h2 id="navigation">زبانه‌ها و پنجره‌ها</h2>
            <div>
              <Tabs
                label="نمای قالب"
                items={tabs}
                active={tab}
                onChange={setTab}
              />
            </div>
            <div className="ds-row">
              <PrimaryButton onClick={() => setOverlay("modal")}>
                باز کردن پنجره
              </PrimaryButton>
              <SecondaryButton onClick={() => setOverlay("sheet")}>
                باز کردن برگهٔ پایین
              </SecondaryButton>
            </div>
            <Modal
              open={overlay === "modal"}
              onClose={close}
              title="پنجرهٔ نمونه"
            >
              <p>برای بستن از دکمهٔ بستن یا کلید Escape استفاده کنید.</p>
            </Modal>
            <BottomSheet
              open={overlay === "sheet"}
              onClose={close}
              title="برگهٔ پایین"
            >
              <p>گزینه‌های پیش‌نمایش</p>
              <SecondaryButton onClick={close}>تأیید</SecondaryButton>
            </BottomSheet>
          </GlassPanel>
          <GlassPanel
            id="projects"
            tabIndex={-1}
            className="ds-stack"
            aria-labelledby="status"
          >
            <h2 id="status">وضعیت محتوا</h2>
            <ProgressIndicator label="پیشرفت ساخت نمونه" value={progress} />
            <div className="ds-row">
              <SecondaryButton
                disabled={progress === 100}
                onClick={() =>
                  setProgress((value) => Math.min(100, value + 20))
                }
              >
                پیشروی
              </SecondaryButton>
            </div>
            <div aria-busy="true">
              <p>در حال بارگیری پروژه‌ها</p>
              <Skeleton />
            </div>
            <EmptyState
              title="پروژه‌ای ثبت نشده است"
              action={<a href="#create">رفتن به نمونهٔ ساخت</a>}
            >
              پروژه‌های آزمایشی در این بخش نمایش داده می‌شوند.
            </EmptyState>
            {failed ? (
              <ErrorState
                title="دریافت پروژه‌ها ممکن نشد"
                action={
                  <SecondaryButton onClick={() => setFailed(false)}>
                    تلاش دوباره
                  </SecondaryButton>
                }
              >
                خطای آزمایشی بارگیری
              </ErrorState>
            ) : (
              <p role="status">بارگیری آزمایشی انجام شد.</p>
            )}
          </GlassPanel>
          <GlassPanel
            id="account"
            tabIndex={-1}
            aria-labelledby="account-title"
          >
            <h2 id="account-title">حساب</h2>
            <p>نمونهٔ مقصد ناوبری موبایل</p>
          </GlassPanel>
        </div>
        <div
          className="ds-lab-nav"
          onClick={(event) => {
            if (event.target instanceof Element) {
              const href = event.target.closest("a")?.hash;
              if (href) setNav(href.slice(1));
            }
          }}
        >
          <BottomNavigation
            label="ناوبری نمونه"
            items={navigation.map((item) => ({
              ...item,
              href: `#${item.id}`,
              current: nav === item.id,
            }))}
          />
        </div>
      </div>
    </main>
  );
}
