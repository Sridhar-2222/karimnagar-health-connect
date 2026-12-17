import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Android App Links: WhatsApp links to this site open the installed Health Jobs app only when this file lists the
// app's package and the SHA-256 of the key that signs it (public fingerprint; key replaced 17 Dec 2026 because the 14 Dec private key could not be found; not a secret).
describe("public/.well-known/assetlinks.json", () => {
  const links = JSON.parse(readFileSync("public/.well-known/assetlinks.json", "utf8"));
  it("lists only the Health Jobs app with the Bharose signing-key fingerprint", () => {
    expect(links).toHaveLength(1);
    expect(links[0].relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    expect(links[0].target.namespace).toBe("android_app");
    expect(links[0].target.package_name).toBe("com.rxfingertip.healthjobs");
    expect(links[0].target.sha256_cert_fingerprints).toEqual([
      "FA:33:E0:6A:7A:66:24:4B:97:33:B5:11:BF:E9:0C:63:E2:A4:9A:C7:F2:5D:FE:48:30:83:1E:53:5D:8D:D9:8F",
    ]);
    for (const fp of links[0].target.sha256_cert_fingerprints) expect(fp).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });
});
