export function readAuthConfig(env: NodeJS.ProcessEnv) {
  const {
    TELEGRAM_CLIENT_ID: clientId,
    TELEGRAM_CLIENT_SECRET: clientSecret,
    CONSOLE_ORIGIN: origin,
  } = env;
  if (!clientId && !clientSecret && !origin) return;
  if (
    !clientId ||
    !/^\d+$/.test(clientId) ||
    !clientSecret ||
    !/^[\x21-\x7e]+$/.test(clientSecret) ||
    !origin
  ) {
    throw new Error(
      "Telegram Console login requires client ID, secret and origin",
    );
  }
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    throw new Error("CONSOLE_ORIGIN must be a valid origin");
  }
  const localHttp =
    env.NODE_ENV !== "production" &&
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.origin !== origin || (url.protocol !== "https:" && !localHttp)) {
    throw new Error(
      "CONSOLE_ORIGIN must be an HTTPS origin or a development loopback origin",
    );
  }

  return {
    clientId,
    clientSecret,
    origin,
    secure: !localHttp,
    idleSeconds: seconds(env.CONSOLE_IDLE_SECONDS, 900, "CONSOLE_IDLE_SECONDS"),
    absoluteSeconds: seconds(
      env.CONSOLE_ABSOLUTE_SECONDS,
      43200,
      "CONSOLE_ABSOLUTE_SECONDS",
    ),
  };
}

function seconds(value: string | undefined, fallback: number, name: string) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < 1 || number > 2147483647) {
    throw new Error(`${name} must be a positive integer in seconds`);
  }
  return number;
}

export type AuthConfig = NonNullable<ReturnType<typeof readAuthConfig>>;
