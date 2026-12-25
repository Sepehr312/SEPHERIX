import * as oidc from "openid-client";

const issuer = "https://oauth.telegram.org";
const server = {
  issuer,
  authorization_endpoint: `${issuer}/auth`,
  token_endpoint: `${issuer}/token`,
  jwks_uri: `${issuer}/.well-known/jwks.json`,
};

export function createTelegramOidc(clientId: string, clientSecret: string) {
  const configuration = new oidc.Configuration(
    server,
    clientId,
    { id_token_signed_response_alg: "RS256" },
    oidc.ClientSecretBasic(clientSecret),
  );
  configuration.timeout = 8;
  oidc.enableNonRepudiationChecks(configuration);
  return configuration;
}

export async function beginTelegramLogin(
  configuration: oidc.Configuration,
  redirectUri: string,
  state: string,
  verifier: string,
) {
  return oidc.buildAuthorizationUrl(configuration, {
    redirect_uri: redirectUri,
    scope: "openid",
    response_type: "code",
    state,
    code_challenge_method: "S256",
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
  });
}

export async function verifyTelegramLogin(
  configuration: oidc.Configuration,
  callback: URL,
  state: string,
  verifier: string,
) {
  const tokens = await oidc.authorizationCodeGrant(
    configuration,
    callback,
    {
      expectedState: state,
      pkceCodeVerifier: verifier,
      idTokenExpected: true,
    },
    { client_id: configuration.clientMetadata().client_id },
  );
  const claims = tokens.claims();
  const now = Math.floor(Date.now() / 1000);
  if (
    !claims ||
    claims.aud !== configuration.clientMetadata().client_id ||
    (claims.azp !== undefined && claims.azp !== claims.aud) ||
    claims.exp <= now ||
    claims.iat > now + 30 ||
    typeof claims.sub !== "string" ||
    !/^[\x21-\x7e]{1,255}$/.test(claims.sub)
  ) {
    throw new Error("Invalid Telegram subject");
  }
  return { issuer, subject: claims.sub };
}
