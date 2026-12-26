import {
  ArrowRight,
  Box,
  ChevronLeft,
  Download,
  Folder,
  Headphones,
  SquarePen,
} from "lucide-react";
import store from "./assets/telegram-store.png";
import { GlassCard } from "./ui/components";

type HomeProps = {
  projects: ReadonlyArray<{ name: string; status?: "draft" }>;
  canCreateFirstProject: boolean;
};

const categories = [
  { label: "فیزیکی", Icon: Box },
  { label: "دیجیتال", Icon: Download },
  { label: "خدمات", Icon: Headphones },
];

export function ConsoleHome({ projects, canCreateFirstProject }: HomeProps) {
  const first = projects[0];
  const draftCount = projects.filter(({ status }) => status === "draft").length;
  return (
    <>
      <GlassCard className="home-hero home-glass" data-project={!!first}>
        <div className="home-hero-body">
          <img className="home-store-art" src={store} alt="" />
          <div>
            {first?.status === "draft" && (
              <span className="home-badge">پیش‌نویس</span>
            )}
            <h1>
              {first ? (
                <bdi>{first.name}</bdi>
              ) : (
                <>
                  فروشگاه خودت
                  <br />
                  را بساز
                </>
              )}
            </h1>
            <p>{first ? "پروژهٔ فروشگاه تلگرامی شما" : "بدون برنامه‌نویسی"}</p>
          </div>
        </div>
        {first || canCreateFirstProject ? (
          <a
            className="ds-button ds-primary home-cta"
            href={first ? "/console/projects" : "/console/create"}
            data-continue={first ? "true" : undefined}
          >
            <ArrowRight aria-hidden="true" />
            {first ? "ادامه ساخت" : "ساخت اولین پروژه"}
          </a>
        ) : (
          <p>ساخت پروژه در این حساب در دسترس نیست.</p>
        )}
      </GlassCard>

      <div className="home-shortcuts">
        <a className="home-shortcut home-glass" href="/console/projects">
          <Folder aria-hidden="true" />
          <span>
            {first ? "پروژه‌ها" : "پروژه‌های من"}
            <small>
              {projects.length.toLocaleString("fa")}
              {first ? "" : " پروژه"}
            </small>
          </span>
          <ChevronLeft aria-hidden="true" />
        </a>
        <a
          className="home-shortcut home-glass"
          href={first ? "/console/projects?status=draft" : "/console/templates"}
        >
          {first ? (
            <SquarePen aria-hidden="true" />
          ) : (
            <Box aria-hidden="true" />
          )}
          <span>
            {first ? "پیش‌نویس‌ها" : "قالب‌ها"}
            {first && <small>{draftCount.toLocaleString("fa")}</small>}
          </span>
          <ChevronLeft aria-hidden="true" />
        </a>
      </div>

      <a className="home-template home-glass" href="/console/templates">
        <img className="home-store-art" src={store} alt="" />
        <div>
          <h2>فروشگاه ترکیبی تلگرام</h2>
          <p>فروش محصولات فیزیکی، دیجیتال و ارائه خدمات در تلگرام.</p>
          <StoreCategories />
        </div>
      </a>
    </>
  );
}

export function StoreCategories() {
  return (
    <ul className="home-categories">
      {categories.map(({ label, Icon }) => (
        <li key={label}>
          <Icon aria-hidden="true" />
          {label}
        </li>
      ))}
    </ul>
  );
}
