export type FirebaseServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
};

/**
 * Parse a service-account JSON value from Vercel.
 * Some dashboard pastes preserve literal line breaks inside the private_key
 * JSON string. Repair only raw control characters inside quoted strings.
 */
export function parseServiceAccountJson(raw: string): FirebaseServiceAccount {
  const input = raw.replace(/^\uFEFF/, "").trim();
  let parsed: unknown;

  try {
    parsed = JSON.parse(input);
  } catch (originalError) {
    let repaired = "";
    let inString = false;
    let escaped = false;

    for (let index = 0; index < input.length; index += 1) {
      const character = input[index];
      if (inString) {
        if (escaped) {
          repaired += character;
          escaped = false;
        } else if (character === "\\") {
          repaired += character;
          escaped = true;
        } else if (character === '"') {
          repaired += character;
          inString = false;
        } else if (character === "\n" || character === "\r") {
          repaired += "\\n";
          if (character === "\r" && input[index + 1] === "\n") index += 1;
        } else if (character === "\t") {
          repaired += "\\t";
        } else {
          repaired += character;
        }
      } else {
        repaired += character;
        if (character === '"') inString = true;
      }
    }

    try {
      parsed = JSON.parse(repaired);
    } catch {
      throw originalError;
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Firebase service account must be a JSON object.");
  }

  const account = parsed as Record<string, unknown>;
  const project_id = typeof account.project_id === "string" ? account.project_id.trim() : "";
  const client_email = typeof account.client_email === "string" ? account.client_email.trim() : "";
  const private_key = typeof account.private_key === "string"
    ? account.private_key.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").trim()
    : "";

  if (!project_id || !client_email || !private_key) {
    throw new Error("Firebase service account is missing required fields.");
  }
  if (!private_key.includes("-----BEGIN PRIVATE KEY-----") || !private_key.includes("-----END PRIVATE KEY-----")) {
    throw new Error("Firebase service account private_key is not a valid PEM key.");
  }

  return { project_id, client_email, private_key };
}
