import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@countermark/core'],
  outputFileTracingIncludes: {
    '/*': ['./bundled-data/**/*'],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '6mb',
    },
  },
};

export default nextConfig;
