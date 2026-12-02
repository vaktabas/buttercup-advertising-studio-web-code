import type { NextConfig } from "next";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_ORIGIN || "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      { source: "/about-us", destination: "/about", permanent: true },
      { source: "/who-we-are", destination: "/about", permanent: true },
      { source: "/contact-us", destination: "/contact", permanent: true },
      { source: "/casestudies", destination: "/case-studies", permanent: true },
      { source: "/portfolio", destination: "/case-studies", permanent: true },
      { source: "/work", destination: "/case-studies", permanent: true },
      { source: "/our-work", destination: "/case-studies", permanent: true },
      { source: "/clients", destination: "/case-studies", permanent: true },
      { source: "/services", destination: "/services/brand-strategy", permanent: true },
      { source: "/branding", destination: "/services/brand-strategy", permanent: true },
      { source: "/packaging-design", destination: "/services/visual-identity", permanent: true },
      { source: "/marketing", destination: "/services/marketing-communication", permanent: true },
      { source: "/industries", destination: "/industries/product-base", permanent: true },
      { source: "/pages/about", destination: "/about", permanent: true },
      { source: "/pages/case-studies", destination: "/case-studies", permanent: true },
      { source: "/pages/blogs", destination: "/blogs", permanent: true },
      { source: "/pages/contact", destination: "/contact", permanent: true },
      { source: "/pages/pricing", destination: "/pricing", permanent: true },
      { source: "/pages/terms", destination: "/terms", permanent: true },
      // Legacy PHP website 301 redirects (non-active legacy slugs only)
      { source: "/careers.php", destination: "/about", permanent: true },
      { source: "/about.php", destination: "/about", permanent: true },
      { source: "/contact.php", destination: "/contact", permanent: true },
    ];
  },
};

export default nextConfig;

