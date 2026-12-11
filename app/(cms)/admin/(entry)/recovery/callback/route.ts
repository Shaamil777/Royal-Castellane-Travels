import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { createCmsRecoveryAuth } from "@/lib/cms/auth/recovery";
import { cmsRecovery } from "@/lib/cms/recovery";
import { privateCache } from "@/lib/cms/request-security";

export function GET() {
  const nonce = randomBytes(16).toString("base64");
  return new Response(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Confirm password recovery | Royal Castellane Holidays Admin</title>
<style nonce="${nonce}">
*,*::before,*::after{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:1.5rem 1rem;background:#f6f5f0;color:#24291f;font:400 1rem/1.55 Inter,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased}
main{width:100%;max-width:27.5rem;display:flex;flex-direction:column;gap:1.15rem}
.brand{display:flex;align-items:center;justify-content:center;gap:.7rem}
.brand img{width:2.45rem;height:2.45rem;border-radius:.55rem;object-fit:contain;background:#30362b;border:1px solid rgb(91 99 79 / 35%);padding:.24rem;box-shadow:0 2px 8px rgb(36 41 31 / 12%)}
.brand-name{font-size:.92rem;font-weight:700;letter-spacing:-.015em;color:#24291f;line-height:1.2}
.brand-tag{font-size:.7rem;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#5b634f;line-height:1.25}
.card{background:#fff;border:1px solid #dce0d4;border-radius:1rem;padding:clamp(1.5rem,3.5vw,2.25rem);box-shadow:0 1px 2px rgb(36 41 31 / 4%),0 18px 40px -22px rgb(36 41 31 / 14%)}
.eyebrow{display:inline-flex;align-items:center;margin:0 0 .55rem;padding:.22rem .6rem;border-radius:999px;background:#eff1ea;color:#5b634f;font-size:.72rem;font-weight:650;letter-spacing:.08em;text-transform:uppercase}
h1{margin:0;font-size:clamp(1.375rem,2.2vw,1.6rem);font-weight:700;line-height:1.2;letter-spacing:-.025em;color:#24291f}
.lead{margin:.55rem 0 1.35rem;color:#56604e;font-size:.9rem;line-height:1.55}
.alert{margin:0 0 1.25rem;padding:.85rem 1rem;border-radius:.65rem;border:1px solid #e7c0be;background:#fdf2f2;color:#8f2626;font-size:.875rem;line-height:1.5}
.alert a{color:#5b634f;font-weight:650;text-underline-offset:.18em}
form{display:grid;gap:.85rem}
form+form{margin-top:.75rem}
button{width:100%;display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:2.9rem;padding:.65rem 1.1rem;border-radius:.6rem;font:600 .9375rem/1.2 inherit;cursor:pointer;transition:background-color .15s ease,border-color .15s ease,opacity .15s ease}
.primary{border:1px solid #5b634f;background:#5b634f;color:#fff}
.primary:hover:not(:disabled){background:#484f40;border-color:#484f40}
.primary:focus-visible{outline:2px solid #5b634f;outline-offset:2px;box-shadow:0 0 0 4px rgb(255 214 159 / 55%)}
.primary:disabled{opacity:.78;cursor:wait}
.secondary{border:1px solid #dce0d4;background:transparent;color:#353f31;font-size:.875rem;min-height:2.75rem}
.secondary:hover:not(:disabled){background:#eff1ea;border-color:#c2c8b8;color:#24291f}
.secondary:focus-visible{outline:2px solid #5b634f;outline-offset:2px}
.foot{display:flex;justify-content:center}
.foot a{display:inline-flex;align-items:center;min-height:2.5rem;color:#56604e;font-size:.84rem;font-weight:550;text-decoration:none}
.foot a:hover{color:#5b634f;text-decoration:underline;text-underline-offset:.18em}
noscript{display:block;margin-top:1rem;padding:.85rem 1rem;border-radius:.65rem;border:1px solid #e6cfa8;background:#fcf5e8;color:#4a3b22;font-size:.875rem}
</style>
</head>
<body><main>
<div class="brand">
  <img src="/assets/images/royal-castellane/logo-640.webp" alt="Royal Castellane Holidays">
  <div>
    <div class="brand-name">Royal Castellane Holidays</div>
    <div class="brand-tag">Admin CMS</div>
  </div>
</div>
<section class="card" aria-labelledby="rc-cb-heading">
<p class="eyebrow">Password Recovery</p>
<h1 id="rc-cb-heading">Confirm password recovery</h1>
<p id="invalid" class="alert" role="alert" hidden>This recovery link is invalid or expired. <a href="/admin/recovery">Request a new link</a>.</p>
<form id="confirm" action="/admin/recovery/callback" method="post" hidden>
<p class="lead">Your recovery link is ready. Continue to set a new CMS password for your administrator account.</p>
<button id="confirm-btn" class="primary" type="submit">Continue</button>
</form>
<form id="cancel" action="/admin/recovery/cancel" method="post" hidden>
<button class="secondary" type="submit">Cancel recovery</button>
</form>
<noscript>Enable JavaScript to continue. <a href="/admin/recovery">Request a new link</a>.</noscript>
</section>
<div class="foot"><a href="/admin/login">← Back to sign in</a></div>
<script nonce="${nonce}">
const query = new URLSearchParams(window.location.search);
const fragment = new URLSearchParams(window.location.hash.slice(1));
window.history.replaceState(null, "", window.location.pathname);
const flow = fragment.get("recovery_flow");
const code = query.get("code");
const hasBearer = fragment.has("access_token") || fragment.has("refresh_token");
const hasFlow = flow && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(flow);
const canContinue = hasFlow && !hasBearer && query.getAll("code").length === 1 &&
    code && /^[A-Za-z0-9_-]{16,256}$/.test(code);
if (canContinue) {
  const confirm = document.getElementById("confirm");
  confirm.addEventListener("formdata", (event) => {
    event.formData.set("flow", flow);
    event.formData.set("code", code);
  });
  if (typeof confirm.querySelector === "function") {
    confirm.addEventListener("submit", () => {
      const btn = confirm.querySelector("button[type='submit']");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Continuing…";
      }
    });
  }
  confirm.hidden = false;
}
const cancel = document.getElementById("cancel");
if (hasFlow) {
  cancel.addEventListener("formdata", (event) => event.formData.set("flow", flow));
}
cancel.hidden = false;
if (!canContinue) document.getElementById("invalid").hidden = false;
</script>
</main></body></html>`, { headers: {
    "Cache-Control": privateCache,
    "Content-Type": "text/html; charset=utf-8",
    // Keep the callback query out of Referer while preserving Origin on the native form POST.
    "Referrer-Policy": "strict-origin",
    "Content-Security-Policy": `default-src 'none'; style-src 'nonce-${nonce}'; img-src 'self'; script-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
    "X-Content-Type-Options": "nosniff",
  } });
}

export function POST(request: NextRequest) {
  return cmsRecovery.completeCallback(request, createCmsRecoveryAuth(), request.cookies);
}
