import type { ProLicenseVerificationResponse } from "./types";

export async function verifyLicenseKey(
  endpoint: string,
  licenseKey: string,
  signal?: AbortSignal,
): Promise<ProLicenseVerificationResponse> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ licenseKey }),
    cache: "no-store",
    signal,
  });
  const result = (await response.json()) as ProLicenseVerificationResponse;

  if (!response.ok || !result.valid) {
    return {
      valid: false,
      error: !result.valid && result.error ? result.error : "The Pro license could not be verified.",
    };
  }

  return result;
}
