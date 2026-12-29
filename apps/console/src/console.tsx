import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import {
  Layers,
  Folder,
  House,
  LogOut,
  Monitor,
  Moon,
  Sun,
  SquarePlus,
  User,
} from "lucide-react";
import { ConsoleHome } from "./home";
import {
  ForgeDraft,
  SelectedTemplate,
  Templates,
  request,
  useCatalog,
  type Choice,
} from "./forge";
import brandCarbon from "./assets/sepherix-mark.png";
import brandWhite from "./assets/sepherix-mark-white.png";
import { Landing } from "./landing";
import { useTelegramTheme } from "./telegram-theme";
import {
  BottomNavigation,
  BottomSheet,
  EmptyState,
  ErrorState,
  GlassCard,
  PrimaryButton,
  SearchInput,
  SecondaryButton,
  TextInput,
} from "./ui/components";
import "./landing.css";
import "./home.css";
import "./forge.css";

type Theme = "auto" | "light" | "dark";
type Project = {
  tenantId: string;
  projectId: string;
  name: string;
  status?: "draft";
};
type Session = { firstName?: string; userId: string; csrfToken: string };
type ProjectList = { projects: Project[]; canCreateFirstProject: boolean };
type State =
  | { kind: "loading" | "error" | "denied" }
  | { kind: "landing"; available: boolean }
  | ({ kind: "ready"; session: Session } & ProjectList);
type Draft = { requestId: string; tenantName: string; projectName: string };

function selectedTheme(): Theme {
  const saved = localStorage.getItem("sepherix-theme");
  return saved === "light" || saved === "dark" ? saved : "auto";
}

export function Console() {
  const [launchedInTelegram] = useState(() => {
    if (new URLSearchParams(location.hash.slice(1)).has("tgWebAppVersion"))
      sessionStorage.setItem("sepherix-palette", "telegram");
    return sessionStorage.getItem("sepherix-palette") === "telegram";
  });
  const [theme, setTheme] = useState(selectedTheme);
  const [createSheet, setCreateSheet] = useState(false);
  const telegramTheme = useTelegramTheme(launchedInTelegram);
  const displayTheme = theme === "auto" ? (telegramTheme ?? theme) : theme;
  const [state, setState] = useState<State>({ kind: "loading" });
  const [path, setPath] = useState(window.location.pathname.replace(/\/$/, ""));
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(
    () => new URLSearchParams(location.search).get("project") ?? undefined,
  );
  const [choice, setChoice] = useState<Choice>();
  const [busy, setBusy] = useState(false);
  const [mutationError, setMutationError] = useState("");
  const pending = useRef<{ userId: string; draft: Draft } | null>(null);
  const account = useRef<string | null>(null);
  const surface = useRef<HTMLDivElement>(null);
  const writes = useRef<AbortController | null>(null);
  const legacyCreate = path === "/console/create";
  const creationOpen = createSheet || legacyCreate;
  const projectOpen = path === "/console/projects" && !!selected;
  const view =
    path === "/console/projects"
      ? "projects"
      : path === "/console/account"
        ? "account"
        : path === "/console/templates"
          ? "templates"
          : "home";

  const retry = useCallback(() => setRefresh((value) => value + 1), []);
  const catalog = useCatalog(
    state.kind === "ready" &&
      (view === "templates" || creationOpen || projectOpen),
    retry,
  );

  useEffect(() => {
    let active: AbortController | undefined;
    function check(background = false) {
      active?.abort();
      const controller = new AbortController();
      const { signal } = controller;
      active = controller;
      if (!background) setState({ kind: "loading" });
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
          if (signal.aborted) return;
          if (account.current !== session.userId) {
            if (account.current !== null) {
              clearPrivate();
              setState({ kind: "loading" });
            }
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
          setState({ kind: "ready", session, ...result });
        } catch {
          if (!signal.aborted)
            setState((previous) =>
              background && previous.kind === "ready"
                ? previous
                : { kind: "error" },
            );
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
      if (document.visibilityState === "visible" && !writes.current)
        check(true);
    }
    function pop() {
      setCreateSheet(false);
      setPath(window.location.pathname.replace(/\/$/, ""));
      setSelected(
        new URLSearchParams(location.search).get("project") ?? undefined,
      );
      setChoice(undefined);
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

  function clearPrivate() {
    pending.current = null;
    account.current = null;
    setCreateSheet(false);
    setSelected(undefined);
    setChoice(undefined);
    setSearch("");
  }

  function closeCreation() {
    setCreateSheet(false);
    setMutationError("");
    if (!pending.current) setChoice(undefined);
    if (legacyCreate) {
      history.replaceState(
        null,
        "",
        "/console" + location.search + location.hash,
      );
      setPath("/console");
    }
  }

  function openProject(projectId?: string, keepChoice = false) {
    const url = new URL("/console/projects", location.origin);
    if (view === "projects") url.search = location.search;
    if (projectId) url.searchParams.set("project", projectId);
    else url.searchParams.delete("project");
    history.pushState(null, "", url.pathname + url.search + location.hash);
    setPath(url.pathname);
    setSelected(projectId);
    setCreateSheet(false);
    if (!keepChoice) setChoice(undefined);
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
    if (link.pathname === "/console/create") {
      if (projectOpen) openProject();
      setCreateSheet(true);
      return;
    }
    if (link.dataset.continue && first) {
      openProject(first.projectId);
      return;
    }
    if (link.pathname === path && link.search === location.search) return;
    history.pushState(null, "", link.pathname + link.search);
    setPath(link.pathname);
    setCreateSheet(false);
    setSearch("");
    setMutationError("");
    setSelected(new URLSearchParams(link.search).get("project") ?? undefined);
    if (!pending.current) setChoice(undefined);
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
        else if (response.status === 409) pending.current = null;
        if (response.ok && draft) {
          const project: { projectId: string; tenantId: string } =
            await response.json();
          pending.current = null;
          const projectId = project.projectId;
          setState((previous) =>
            previous.kind === "ready"
              ? {
                  ...previous,
                  canCreateFirstProject: false,
                  projects: previous.projects.some(
                    (entry) => entry.projectId === projectId,
                  )
                    ? previous.projects
                    : [
                        ...previous.projects,
                        {
                          ...project,
                          name: draft.projectName,
                          status: "draft",
                        },
                      ],
                }
              : previous,
          );
          openProject(projectId, true);
          retry();
        } else if (response.ok || response.status === 401)
          window.location.assign("/console");
        else if (response.status === 403) setState({ kind: "denied" });
        else {
          setChoice(undefined);
          setMutationError(
            "ساخت پروژهٔ اول انجام نشد. پروژه‌های موجود را از بخش پروژه‌ها بررسی کنید.",
          );
          retry();
        }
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
    if (writes.current || !choice) return;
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

  const brand = (
    <>
      <img src={brandCarbon} width="350" height="75" alt="SEPHERIX" />
      <img
        className="home-brand-white"
        src={brandWhite}
        width="350"
        height="75"
        alt="SEPHERIX"
      />
    </>
  );

  function draftForm(session: Session) {
    return (
      <form
        className="console-feature"
        onSubmit={(event) => createProject(event, session)}
      >
        {choice && <SelectedTemplate choice={choice} />}
        {!pending.current && (
          <SecondaryButton onClick={() => setChoice(undefined)}>
            انتخاب قالب دیگر
          </SecondaryButton>
        )}
        <TextInput
          name="tenantName"
          label="نام کسب‌وکار"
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
          {pending.current ? "تلاش مجدد" : "ایجاد پیش‌نویس"}
        </PrimaryButton>
      </form>
    );
  }

  return (
    <div
      ref={surface}
      onClick={navigate}
      className="ds console-landing console-home"
      data-palette="telegram"
      data-theme={displayTheme}
    >
      {state.kind === "ready" && (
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
            {brand}
          </a>
          <a className="home-account" href="/console/account" aria-label="حساب">
            <User aria-hidden="true" />
          </a>
        </header>
      )}
      {state.kind === "landing" && (
        <Landing
          available={state.available}
          brand={<div className="home-brand">{brand}</div>}
        />
      )}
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
                firstName={state.session.firstName}
                projects={state.projects}
                canCreateFirstProject={state.canCreateFirstProject}
              />
            )}
            {view === "projects" && (
              <>
                <h1>{draftsOnly ? "پیش‌نویس‌ها" : "پروژه‌های من"}</h1>
                <p>مدیریت و ادامهٔ ساخت پروژه‌ها</p>
                {draftsOnly && <a href="/console/projects">همهٔ پروژه‌ها</a>}
                {state.projects.length > 0 && (
                  <div className="console-search">
                    <SearchInput
                      label="جست‌وجو در پروژه‌ها"
                      placeholder="جست‌وجوی پروژه"
                      value={search}
                      onChange={(event) => setSearch(event.currentTarget.value)}
                    />
                  </div>
                )}
                {!visible.length && (
                  <GlassCard>
                    <EmptyState
                      heading="h2"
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
                    className="console-project-row home-glass"
                    key={project.projectId}
                  >
                    <div className="console-project-info">
                      <Folder aria-hidden="true" />
                      <div>
                        <h2>
                          <bdi>{project.name}</bdi>
                        </h2>
                        <span className="home-badge">
                          {project.status === "draft"
                            ? "پیش‌نویس"
                            : "پروژهٔ تخصیص‌یافته"}
                        </span>
                      </div>
                    </div>
                    {project.status === "draft" && (
                      <PrimaryButton
                        onClick={() => openProject(project.projectId)}
                      >
                        ادامه ساخت
                      </PrimaryButton>
                    )}
                  </GlassCard>
                ))}
              </>
            )}
            {view === "templates" && (
              <>
                <h1>قالب‌ها</h1>
                <p>قالب فروشگاه برای ساخت سریع پروژه</p>
                {!state.canCreateFirstProject && (
                  <p>
                    ساخت در Console فعلاً به اولین پروژهٔ مالک محدود است. برای
                    ادامه به <a href="/console/projects">پروژه‌ها</a> بروید.
                  </p>
                )}
                <Templates
                  data={catalog}
                  onSelect={
                    state.canCreateFirstProject
                      ? (entry) => {
                          setChoice(entry);
                          setCreateSheet(true);
                        }
                      : undefined
                  }
                />
              </>
            )}
            {view === "account" && (
              <>
                <h1>حساب کاربری</h1>
                <p>مدیریت حساب و تنظیمات برنامه</p>
                <GlassCard className="console-profile home-glass">
                  <User aria-hidden="true" />
                  <dl>
                    <dt>شناسهٔ حساب</dt>
                    <dd>
                      <bdi dir="ltr">{state.session.userId}</bdi>
                    </dd>
                  </dl>
                </GlassCard>
                <GlassCard className="home-glass">
                  <fieldset>
                    <legend>ظاهر برنامه</legend>
                    <div className="console-theme-options">
                      {(
                        [
                          ["light", "روز", Sun],
                          ["dark", "شب", Moon],
                          ["auto", "خودکار", Monitor],
                        ] as const
                      ).map(([value, label, Icon]) => (
                        <label key={value}>
                          <input
                            type="radio"
                            name="console-theme"
                            value={value}
                            checked={theme === value}
                            onChange={() => changeTheme(value)}
                          />
                          <Icon aria-hidden="true" />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </GlassCard>
                <SecondaryButton onClick={() => void mutate(state.session)}>
                  <LogOut aria-hidden="true" /> خروج از این نشست
                </SecondaryButton>
                {mutationError && <p role="alert">{mutationError}</p>}
              </>
            )}
          </main>
          <BottomSheet
            open={creationOpen || projectOpen}
            title={projectOpen ? (current?.name ?? "ادامه ساخت") : "ساخت پروژه"}
            onClose={() => (projectOpen ? openProject() : closeCreation())}
          >
            {projectOpen &&
              (current?.status === "draft" ? (
                <ForgeDraft
                  key={current.projectId}
                  projectId={current.projectId}
                  name={current.name}
                  csrfToken={state.session.csrfToken}
                  initialChoice={choice}
                  catalog={catalog}
                  onExpired={retry}
                />
              ) : (
                <p role="alert">پیش‌نویس در دسترس این حساب نیست.</p>
              ))}
            {creationOpen && (
              <div className="forge-stack">
                {state.canCreateFirstProject || pending.current ? (
                  choice ? (
                    draftForm(state.session)
                  ) : (
                    <Templates data={catalog} onSelect={setChoice} />
                  )
                ) : (
                  <p>
                    ساخت در Console فعلاً به اولین پروژهٔ مالک محدود است. برای
                    ادامه به <a href="/console/projects">پروژه‌ها</a> بروید.
                  </p>
                )}
                {mutationError && <p role="alert">{mutationError}</p>}
              </div>
            )}
          </BottomSheet>
          <BottomNavigation
            label="ناوبری اصلی"
            items={[
              {
                href: "/console",
                label: "خانه",
                icon: <House aria-hidden="true" />,
                current: view === "home" && !creationOpen,
              },
              {
                href: "/console/templates",
                label: "قالب‌ها",
                icon: <Layers aria-hidden="true" />,
                current: view === "templates" && !creationOpen,
              },
              {
                href: "/console/create",
                label: "ساخت",
                icon: <SquarePlus aria-hidden="true" />,
                current: creationOpen,
              },
              {
                href: "/console/projects",
                label: "پروژه‌ها",
                icon: <Folder aria-hidden="true" />,
                current: view === "projects" && !creationOpen,
              },
              {
                href: "/console/account",
                label: "حساب",
                icon: <User aria-hidden="true" />,
                current: view === "account" && !creationOpen,
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
