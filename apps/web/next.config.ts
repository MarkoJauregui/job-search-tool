import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // How create-next-app wires Tailwind 4 into Turbopack.
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
