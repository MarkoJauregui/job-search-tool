import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Runs Tailwind over every CSS file. This is how create-next-app wires
  // Tailwind 4 into Turbopack, Next's bundler.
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
