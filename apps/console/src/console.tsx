import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import {
  Box,
  Folder,
  House,
  LayoutGrid,
  Moon,
  Sun,
  SquarePlus,
  Plus,
  ShoppingBag,
  User,
} from "lucide-react";
import { ConsoleHome } from "./home";
import brandCarbon from "./assets/sepherix-mark.png";
import brandWhite from "./assets/sepherix-mark-white.png";
import { Landing } from "./landing";
import { useTelegramTheme } from "./telegram-theme";
import {
  BottomNavigation,
  EmptyState,
  ErrorState,
  GlassCard,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
  Select,
  TextInput,
} from "./ui/components";
import "./landing.css";
import "./home.css";

type Theme = "auto" | "light" | "dark";
type Project = {
  tenantId: string;
  projectId: string;
  name: string;
  status?: "draft";
};
type Session = { userId: string; csrfToken: string };
type ProjectList = { projects: Project[]; canCreateFirstProject: boolean };
type State =
  | { kind: "loading" | "error" | "denied" }
  | { kind: "landing"; available: boolean }
  | ({ kind: "ready"; session: Session } & ProjectList);
type Draft = { requestId: string; tenantName: string; projectName: string };

function request(path: string, options?: RequestInit) {
  return fetch(path, {
    ...options,
    cache: "no-store",
    credentials: "same-origin",
  });
}

function selectedTheme(): Theme {
  const saved = localStorage.getItem("sepherix-theme");
  return saved === "light" || saved === "dark" ? saved : "auto";
}

export function Console() {
  const [palette] = useState(() => {
    if (new URLSearchParams(location.hash.slice(1)).has("tgWebAppVersion"))
      sessionStorage.setItem("sepherix-palette", "telegram");
    return sessionStorage.getItem("sepherix-palette") === "telegram"
      ? "telegram"
      : "web";
  });
  const [theme, setTheme] = useState(() =>
    palette === "telegram" ? "auto" : selectedTheme(),
  );
  const telegramTheme = useTelegramTheme(palette === "telegram");
  const displayTheme = theme === "auto" ? (telegramTheme ?? theme) : theme;
  const [state, setState] = useState<State>({ kind: "loading" });
  const [path, setPath] = useState(window.location.pathname.replace(/\/$/, ""));
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [mutationError, setMutationError] = useState("");
  const pending = useRef<{ userId: string; draft: Draft } | null>(null);
  const account = useRef<string | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const writes = useRef<AbortController | null>(null);
  const view =
    path === "/console/projects"
      ? "projects"
      : path === "/console/create"
        ? "create"
        : path === "/console/account"
          ? "account"
          : path === "/console/templates"
            ? "templates"
            : "home";

  useEffect(() => {
    let active: AbortController | undefined;
    function check() {
      active?.abort();
      const controller = new AbortController();
      const { signal } = controller;
      active = controller;
      setState({ kind: "loading" });
      void (async () => {
        try {
          const response = await request("/api/console/session", { signal });
          if (signal.aborted) return;
          if (response.status === 401 || response.status === 404) {
            clearPrivate();
            setState({ kind: "landing", available: response.status === 401 });
            return;
          }
          if (response.status === 403) {
            clearPrivate();
            setState({ kind: "denied" });
            return;
          }
          if (!response.ok) throw new Error("Session");
          const session: Session = await response.json();
          if (account.current !== session.userId) {
            clearPrivate();
            account.current = session.userId;
          }
          const list = await request("/api/console/projects", { signal });
          if (signal.aborted) return;
          if (list.status === 401 || list.status === 403) {
            clearPrivate();
            setState(
              list.status === 401
                ? { kind: "landing", available: true }
                : { kind: "denied" },
            );
            return;
          }
          if (!list.ok) throw new Error("Projects");
          const result: ProjectList = await list.json();
          if (signal.aborted) return;
          if (!result.canCreateFirstProject) pending.current = null;
          setSelected((previous) =>
            result.projects.some((project) => project.projectId === previous)
              ? previous
              : undefined,
          );
          setState({ kind: "ready", session, ...result });
        } catch {
          if (!signal.aborted) setState({ kind: "error" });
        } finally {
          if (!signal.aborted && surface.current)
            surface.current.hidden = false;
        }
      })();
    }

    function hide() {
      active?.abort();
      writes.current?.abort();
      if (surface.current) surface.current.hidden = true;
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) check();
    }
    function validateVisible() {
      if (document.visibilityState === "visible" && !writes.current) check();
    }
    function pop() {
      setPath(window.location.pathname.replace(/\/$/, ""));
      setSelected(undefined);
      setSearch("");
      check();
    }
    check();
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    window.addEventListener("popstate", pop);
    document.addEventListener("visibilitychange", validateVisible);
    return () => {
      active?.abort();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("popstate", pop);
      document.removeEventListener("visibilitychange", validateVisible);
    };
  }, [refresh]);

  function retry() {
    setRefresh((value) => value + 1);
  }

  function clearPrivate() {
    pending.current = null;
    account.current = null;
    setSelected(undefined);
    setSearch("");
  }

  function navigate(
    event: MouseEvent<HTMLAnchorElement> | MouseEvent<HTMLDivElement>,
  ) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !(event.target instanceof Element)
    )
      return;
    const link = event.target.closest("a");
    if (
      !link ||
      link.origin !== location.origin ||
      !/^\/console(?:\/(projects|account|templates|create))?$/.test(
        link.pathname,
      )
    )
      return;
    event.preventDefault();
    if (link.pathname === path && link.search === location.search) return;
    history.pushState(null, "", link.pathname + link.search);
    setPath(link.pathname);
    setSearch("");
    setMutationError("");
    setSelected(link.dataset.continue ? first?.projectId : undefined);
    window.scrollTo(0, 0);
    retry();
  }

  async function mutate(session: Session, draft?: Draft) {
    if (writes.current) return;
    const controller = new AbortController();
    writes.current = controller;
    setBusy(true);
    setMutationError("");
    if (!draft) setState({ kind: "loading" });
    try {
      const response = await request(
        draft ? "/api/console/bootstrap" : "/auth/logout",
        {
          method: "POST",
          headers: {
            "X-CSRF-Token": session.csrfToken,
            ...(draft ? { "Content-Type": "application/json" } : {}),
          },
          body: draft ? JSON.stringify(draft) : undefined,
          signal: controller.signal,
        },
      );
      if (
        response.ok ||
        response.status === 401 ||
        response.status === 403 ||
        response.status === 409
      ) {
        if (!draft || response.status === 401 || response.status === 403)
          clearPrivate();
        else pending.current = null;
        if (response.ok && draft) window.location.assign("/console/projects");
        else if (response.ok || response.status === 401)
          window.location.assign("/console");
        else if (response.status === 403) setState({ kind: "denied" });
        else retry();
        return;
      }
      throw new Error("Write failed");
    } catch {
      if (!controller.signal.aborted) {
        setMutationError(
          draft
            ? "پاسخ ساخت پروژه دریافت نشد. همان درخواست را دوباره بفرستید."
            : "خروج تأیید نشد. دوباره تلاش کنید.",
        );
        if (!draft) retry();
      }
    } finally {
      writes.current = null;
      setBusy(false);
    }
  }

  function createProject(event: FormEvent<HTMLFormElement>, session: Session) {
    event.preventDefault();
    if (writes.current) return;
    const data = new FormData(event.currentTarget);
    const tenantName = String(data.get("tenantName") ?? "").trim();
    const projectName = String(data.get("projectName") ?? "").trim();
    if (!tenantName || !projectName) {
      setMutationError("نام فروشگاه و پروژه را وارد کنید.");
      return;
    }
    const existing =
      pending.current?.userId === session.userId
        ? pending.current.draft
        : undefined;
    const draft = existing ?? {
      requestId: crypto.randomUUID(),
      tenantName,
      projectName,
    };
    pending.current = { userId: session.userId, draft };
    void mutate(session, draft);
  }

  function changeTheme(value: string) {
    if (value === "auto" || value === "light" || value === "dark") {
      setTheme(value);
      localStorage.setItem("sepherix-theme", value);
    }
  }

  const current =
    state.kind === "ready"
      ? state.projects.find((project) => project.projectId === selected)
      : undefined;
  const first = state.kind === "ready" ? state.projects[0] : undefined;
  const query = search.trim().toLocaleLowerCase("fa");
  const draftsOnly =
    view === "projects" &&
    new URLSearchParams(location.search).get("status") === "draft";
  const isHome = state.kind === "ready" && view === "home";
  const visible =
    state.kind === "ready"
      ? state.projects.filter(
          (project) =>
            (!draftsOnly || project.status === "draft") &&
            project.name.toLocaleLowerCase("fa").includes(query),
        )
      : [];
  const createLink = (
    <a className="ds-button ds-primary" href="/console/create">
      ساخت اولین پروژه
    </a>
  );

  return (
    <div
      ref={surface}
      onClick={navigate}
      className={
        isHome ? "ds console-landing console-home" : "ds console-landing"
      }
      data-palette={palette}
      data-theme={displayTheme}
    >
      {isHome ? (
        <header className="console-landing-header">
          <button
            type="button"
            className="home-theme"
            aria-label="تغییر حالت روز و شب"
            onClick={() => {
              const dark =
                displayTheme === "dark" ||
                (displayTheme === "auto" &&
                  matchMedia("(prefers-color-scheme: dark)").matches);
              setTheme(dark ? "light" : "dark");
            }}
          >
            <Sun className="home-sun" aria-hidden="true" />
            <Moon className="home-moon" aria-hidden="true" />
          </button>
          <a href="/console" className="home-brand" aria-label="SEPHERIX">
            <img src={brandCarbon} width="350" height="75" alt="" />
            <img
              className="home-brand-white"
              src={brandWhite}
              width="350"
              height="75"
              alt=""
            />
          </a>
          <a className="home-account" href="/console/account" aria-label="حساب">
            <User aria-hidden="true" />
          </a>
        </header>
      ) : (
        <header className="console-landing-header">
          <a href="/console" className="console-wordmark">
            <bdi lang="en">SEPHERIX</bdi>
          </a>
          <div className="console-header-actions">
            {state.kind === "ready" && (
              <a className="ds-button ds-secondary" href="/console/account">
                حساب
              </a>
            )}
            <Select
              label="ظاهر"
              value={theme}
              onChange={(event) => changeTheme(event.currentTarget.value)}
            >
              <option value="auto">خودکار</option>
              <option value="light">روز</option>
              <option value="dark">شب</option>
            </Select>
          </div>
        </header>
      )}
      {state.kind === "landing" && <Landing available={state.available} />}
      {state.kind === "loading" && (
        <main className="console-content">
          <p role="status">در حال بررسی نشست و پروژه‌ها…</p>
        </main>
      )}
      {(state.kind === "error" || state.kind === "denied") && (
        <main className="console-content">
          <GlassCard>
            <ErrorState
              title={
                state.kind === "denied" ? "دسترسی رد شد" : "ارتباط برقرار نشد"
              }
              action={
                <SecondaryButton onClick={retry}>تلاش مجدد</SecondaryButton>
              }
            >
              {state.kind === "denied"
                ? "دسترسی این نشست تأیید نشد."
                : "بررسی نشست یا دریافت پروژه‌ها کامل نشد."}
            </ErrorState>
          </GlassCard>
        </main>
      )}
      {state.kind === "ready" && (
        <>
          <main className="console-content">
            {view === "home" && (
              <ConsoleHome
                projects={state.projects}
                canCreateFirstProject={state.canCreateFirstProject}
              />
            )}
            {view === "projects" && (
              <>
                <h1>{draftsOnly ? "پیش‌نویس‌ها" : "پروژه‌های من"}</h1>
                {draftsOnly && <a href="/console/projects">همهٔ پروژه‌ها</a>}
                {state.projects.length > 0 && (
                  <SearchInput
                    label="جست‌وجو در پروژه‌ها"
                    value={search}
                    onChange={(event) => setSearch(event.currentTarget.value)}
                  />
                )}
                {!visible.length && (
                  <GlassCard>
                    <EmptyState
                      title={
                        draftsOnly || state.projects.length
                          ? "پروژه‌ای پیدا نشد"
                          : "پروژه‌ای در دسترس نیست"
                      }
                      action={
                        state.canCreateFirstProject ? createLink : undefined
                      }
                    >
                      {draftsOnly && !query
                        ? "پیش‌نویسی در این حساب در دسترس نیست."
                        : state.projects.length
                          ? "نام دیگری را جست‌وجو کنید."
                          : "پروژه‌های مجاز حساب در این صفحه نمایش داده می‌شوند."}
                    </EmptyState>
                  </GlassCard>
                )}
                {visible.map((project) => (
                  <GlassCard
                    className="console-project-row"
                    key={project.projectId}
                  >
                    <div>
                      <h2>{project.name}</h2>
                      <p>
                        {project.status === "draft"
                          ? "پیش‌نویس"
                          : "پروژهٔ تخصیص‌یافته"}
                      </p>
                    </div>
                    <SecondaryButton
                      onClick={() => {
                        setSelected(project.projectId);
                        retry();
                      }}
                    >
                      ادامهٔ پروژه
                    </SecondaryButton>
                  </GlassCard>
                ))}
                {current && (
                  <GlassCard className="console-feature" aria-live="polite">
                    <h2>{current.name}</h2>
                    <p>
                      ویرایش و شخصی‌سازی پروژه در مرحلهٔ بعد در دسترس قرار
                      می‌گیرد.
                    </p>
                  </GlassCard>
                )}
              </>
            )}
            {view === "create" && (
              <>
                <h1>ساخت پروژه</h1>
                <GlassCard>
                  {state.canCreateFirstProject ? (
                    <form
                      className="console-feature"
                      onSubmit={(event) => createProject(event, state.session)}
                    >
                      <TextInput
                        name="tenantName"
                        label="نام فروشگاه"
                        required
                        maxLength={120}
                        readOnly={busy || !!pending.current}
                        defaultValue={pending.current?.draft.tenantName}
                      />
                      <TextInput
                        name="projectName"
                        label="نام پروژه"
                        required
                        maxLength={120}
                        readOnly={busy || !!pending.current}
                        defaultValue={pending.current?.draft.projectName}
                      />
                      <PrimaryButton type="submit" loading={busy}>
                        {pending.current ? "تلاش مجدد" : "ساخت اولین پروژه"}
                      </PrimaryButton>
                      {mutationError && <p role="alert">{mutationError}</p>}
                    </form>
                  ) : (
                    <p>ساخت پروژه در این حساب در دسترس نیست.</p>
                  )}
                </GlassCard>
              </>
            )}
            {view === "templates" && (
              <>
                <h1>قالب‌ها</h1>
                <GlassCard className="console-feature">
                  <ShoppingBag aria-hidden="true" />
                  <h2>فروشگاه ترکیبی تلگرام</h2>
                  <p>یک قالب با بخش‌های کالای فیزیکی، محصول دیجیتال و خدمات.</p>
                  <p>انتخاب و شخصی‌سازی قالب هنوز در دسترس نیست.</p>
                </GlassCard>
              </>
            )}
            {view === "account" && (
              <>
                <h1>حساب</h1>
                <GlassCard className="console-feature">
                  <SecondaryButton onClick={() => void mutate(state.session)}>
                    خروج از این نشست
                  </SecondaryButton>
                  {mutationError && <p role="alert">{mutationError}</p>}
                </GlassCard>
              </>
            )}
          </main>
          <BottomNavigation
            label="ناوبری اصلی"
            items={[
              {
                href: "/console",
                label: "خانه",
                icon: <House aria-hidden="true" />,
                current: view === "home",
              },
              {
                href: "/console/templates",
                label: "قالب‌ها",
                icon: isHome ? (
                  <Box aria-hidden="true" />
                ) : (
                  <LayoutGrid aria-hidden="true" />
                ),
                current: view === "templates",
              },
              {
                href: "/console/create",
                label: "ساخت",
                icon: isHome ? (
                  <SquarePlus aria-hidden="true" />
                ) : (
                  <Plus aria-hidden="true" />
                ),
                current: view === "create",
              },
              {
                href: "/console/projects",
                label: "پروژه‌ها",
                icon: <Folder aria-hidden="true" />,
                current: view === "projects",
              },
              {
                href: "/console/account",
                label: "حساب",
                icon: <User aria-hidden="true" />,
                current: view === "account",
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
