export const consoleHtml = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>ورود آزمایشی SEPHERIX</title>
  <script src="/console.js" defer></script>
</head>
<body>
  <main>
    <h1>کنسول SEPHERIX</h1>
    <p id="status" role="status">در حال بررسی نشست…</p>
    <form id="login" action="/auth/telegram/start" method="post" enctype="text/plain" hidden>
      <button>ورود با تلگرام</button>
    </form>
    <form id="bootstrap" hidden>
      <p><label>نام کسب‌وکار <input name="tenantName" required maxlength="120"></label></p>
      <p><label>نام پروژه <input name="projectName" required maxlength="120"></label></p>
      <button>ایجاد اولین پروژهٔ پیش‌نویس</button>
    </form>
    <p><button id="logout" type="button" hidden>خروج</button></p>
  </main>
</body>
</html>`;

export const consoleScript = `
const status = document.querySelector("#status");
const login = document.querySelector("#login");
const bootstrap = document.querySelector("#bootstrap");
const logout = document.querySelector("#logout");
let csrfToken;
let pending;

async function showSession() {
  const response = await fetch("/api/console/session");
  if (response.status === 401) {
    login.hidden = false;
    const outcome = new URLSearchParams(location.search).get("login");
    const messages = {
      cancelled: "ورود لغو شد. می‌توانید دوباره تلاش کنید.",
      failed: "ورود تکمیل نشد. دوباره تلاش کنید.",
    };
    status.textContent = Object.hasOwn(messages, outcome)
      ? messages[outcome]
      : "برای ادامه با تلگرام وارد شوید.";
    if (location.search) history.replaceState(null, "", "/console");
    return;
  }
  if (!response.ok) throw new Error();
  ({ csrfToken } = await response.json());
  status.textContent = "نشست فعال است.";
  bootstrap.hidden = false;
  logout.hidden = false;
}

bootstrap.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = bootstrap.querySelector("button");
  button.disabled = true;
  try {
    const values = new FormData(bootstrap);
    const tenantName = values.get("tenantName").trim();
    const projectName = values.get("projectName").trim();
    if (!pending || pending.tenantName !== tenantName || pending.projectName !== projectName) {
      pending = { requestId: crypto.randomUUID(), tenantName, projectName };
    }
    const response = await fetch("/api/console/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
      body: JSON.stringify(pending),
    });
    if (response.status === 401) return location.reload();
    if (response.status === 409 || response.status === 403) {
      status.textContent = "ایجاد پروژهٔ اولیه برای این حساب امکان‌پذیر نیست.";
      return;
    }
    if (!response.ok) throw new Error();
    const { tenantId, projectId } = await response.json();
    const project = await fetch("/api/console/tenants/" + tenantId + "/projects/" + projectId);
    if (!project.ok) throw new Error();
    const { name } = await project.json();
    status.textContent = "پروژهٔ پیش‌نویس ایجاد شد. " + name;
    bootstrap.hidden = true;
  } catch {
    status.textContent = "عملیات کامل نشد. دوباره تلاش کنید.";
  } finally {
    button.disabled = false;
  }
});

logout.addEventListener("click", async () => {
  logout.disabled = true;
  try {
    const response = await fetch("/auth/logout", {
      method: "POST", headers: { "X-CSRF-Token": csrfToken },
    });
    if (response.ok || response.status === 401) return location.reload();
    throw new Error();
  } catch {
    status.textContent = "خروج تکمیل نشد. دوباره تلاش کنید.";
    logout.disabled = false;
  }
});

showSession().catch(() => { status.textContent = "بررسی نشست انجام نشد. صفحه را دوباره بارگیری کنید."; });
`;
