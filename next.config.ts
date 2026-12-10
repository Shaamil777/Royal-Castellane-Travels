import "./retry-mkdir.js";
import type { NextConfig } from "next";
import { BASE_SECURITY_HEADERS, HSTS_HEADER } from "./lib/cms/security-headers";

const nextConfig: NextConfig = {
  logging: {
    incomingRequests: {
      // The default recovery redirect carries a one-time code in its query.
      ignore: [/^\/admin\/recovery\/callback(?:[/?]|$)/, /[?&](?:code|error_description)=/i],
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [...BASE_SECURITY_HEADERS],
      },
      {
        source: "/:path*",
        has: [{ type: "header", key: "x-forwarded-proto", value: "https" }],
        headers: [HSTS_HEADER],
      },
    ];
  },
};

export default nextConfig;
