import { Box, Download, Headphones, Plus } from "lucide-react";
import { GlassCard } from "./ui/components";

type HomeProps = {
  firstName?: string;
  projects: ReadonlyArray<{
    projectId?: string;
    name: string;
    status?: "draft";
  }>;
  canCreateFirstProject: boolean;
};

const categories = [
  { label: "فیزیکی", Icon: Box },
  { label: "دیجیتال", Icon: Download },
  { label: "خدمات", Icon: Headphones },
];

export function ConsoleHome({
  firstName,
  projects,
  canCreateFirstProject,
}: HomeProps) {
  const first = projects[0];
  return (
    <>
      <div className="tg-greeting">
        سلام
        {firstName && (
          <>
            {" "}
            <bdi>{firstName}</bdi>
          </>
        )}
      </div>
      <GlassCard className="home-hero home-glass" data-project={!!first}>
        <div className="home-hero-body">
          <div className="tg-art" aria-hidden="true" />
          <div>
            <h1>ربات یا مینی‌اپ تلگرام بساز</h1>
            {canCreateFirstProject || first ? (
              <a
                className="ds-button ds-primary home-cta"
                href={
                  canCreateFirstProject
                    ? "/console/create"
                    : "/console/projects"
                }
                data-continue={
                  !canCreateFirstProject && first ? "true" : undefined
                }
              >
                <Plus aria-hidden="true" />
                {canCreateFirstProject ? "ساخت پروژه" : "ادامه ساخت"}
              </a>
            ) : (
              <p>ساخت پروژه در این حساب در دسترس نیست.</p>
            )}
          </div>
        </div>
      </GlassCard>
      {first && (
        <section className="tg-recent">
          <h2>پروژه‌های اخیر</h2>
          {projects.slice(0, 2).map((project) => (
            <a
              className="home-glass"
              data-booking={/نوبت|رزرو/.test(project.name) || undefined}
              key={project.projectId ?? project.name}
              href={
                project.projectId
                  ? `/console/projects?project=${encodeURIComponent(project.projectId)}`
                  : "/console/projects"
              }
            >
              <bdi>{project.name}</bdi>
              <small>{project.status === "draft" ? "پیش‌نویس" : ""}</small>
            </a>
          ))}
        </section>
      )}

      <section className="tg-gallery">
        <h2>قالب‌های پیشنهادی</h2>
        <div>
          {[
            { image: "shoes", label: "فروشگاه آنلاین" },
            { image: "cafe", label: "منوی کافه" },
            { image: "salon", label: "رزرو نوبت" },
          ].map(({ image, label }) => (
            <a key={label} className="home-glass" href="/console/templates">
              <div className={image} aria-hidden="true" />
              {label}
            </a>
          ))}
        </div>
      </section>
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
