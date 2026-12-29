import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@countermark/core'],
  experimental: {
    serverActions: {
      bodySizeLimit: '6mb',
    },
  },
};

export default nextConfig;
