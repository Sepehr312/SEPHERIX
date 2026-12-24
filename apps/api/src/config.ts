function readPort(value: string, name: string) {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(`${name} must be a TCP port from 1 to 65535`);
  }
  return port;
}

function readValue(value: string, name: string) {
  if (!value.trim()) {
    throw new Error(`${name} must be non-empty`);
  }
  return value;
}

export function readConfig(env: NodeJS.ProcessEnv) {
  return {
    port: readPort(env.API_PORT ?? "3000", "API_PORT"),
    postgres: {
      host: "127.0.0.1",
      port: readPort(env.POSTGRES_PORT ?? "55432", "POSTGRES_PORT"),
      database: readValue(env.POSTGRES_DB ?? "sepherix", "POSTGRES_DB"),
      user: readValue(env.POSTGRES_USER ?? "sepherix_dev", "POSTGRES_USER"),
      password: readValue(
        env.POSTGRES_PASSWORD ?? "local-dev-only",
        "POSTGRES_PASSWORD",
      ),
      connectionTimeoutMillis: 1000,
      query_timeout: 1000,
    },
  };
}
