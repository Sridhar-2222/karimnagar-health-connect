import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Android App Links: WhatsApp links to this site open the installed Health Jobs app only when this file lists the
// app's package and the SHA-256 of the key that signs it (public fingerprint, created 14 Dec 2026; not a secret).
describe("public/.well-known/assetlinks.json", () => {
  const links = JSON.parse(readFileSync("public/.well-known/assetlinks.json", "utf8"));
  it("lists only the Health Jobs app with the Bharose signing-key fingerprint", () => {
    expect(links).toHaveLength(1);
    expect(links[0].relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    expect(links[0].target.namespace).toBe("android_app");
    expect(links[0].target.package_name).toBe("com.rxfingertip.healthjobs");
    expect(links[0].target.sha256_cert_fingerprints).toEqual([
      "48:96:C0:8A:39:DE:64:9A:63:83:ED:8E:6E:FB:F5:0C:B3:D3:D7:65:E7:83:06:EC:9F:BF:65:DA:8C:3D:95:AF",
    ]);
    for (const fp of links[0].target.sha256_cert_fingerprints) expect(fp).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });
});
