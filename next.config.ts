import type { NextConfig } from "next";

// عند البناء على GitHub Pages (GITHUB_PAGES=true) بنطلع موقع ثابت (static export)
const isPages = process.env.GITHUB_PAGES === "true";
const repoName = (process.env.GITHUB_REPOSITORY || "").split("/")[1] || "";
const basePath =
  isPages && repoName && !repoName.endsWith(".github.io") ? `/${repoName}` : "";

const nextConfig: NextConfig = {
  ...(isPages
    ? { output: "export" as const, trailingSlash: true, basePath, images: { unoptimized: true } }
    : {}),
};

export default nextConfig;
