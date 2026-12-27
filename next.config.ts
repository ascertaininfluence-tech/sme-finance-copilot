import type {NextConfig} from 'next';
import {PHASE_DEVELOPMENT_SERVER} from 'next/constants';

export default function nextConfig(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    eslint: {
      ignoreDuringBuilds: true,
    },
    typescript: {
      ignoreBuildErrors: true,
    },
    // Allow access to remote image placeholder.
    images: {
      remotePatterns: [
        {
          protocol: 'https',
          hostname: 'picsum.photos',
          port: '',
          pathname: '/**', // This allows any path under the hostname
        },
      ],
    },
    output: 'standalone',
    serverExternalPackages: ['pg'],
    outputFileTracingExcludes: {
      '*': [
        './node_modules/typescript/**/*',
        './node_modules/caniuse-lite/**/*',
        './node_modules/eslint/**/*',
        './node_modules/eslint-config-next/**/*',
        './node_modules/firebase-tools/**/*',
        './node_modules/vitest/**/*',
        './node_modules/sharp/**/*',
        './node_modules/@img/**/*',
        './node_modules/next/dist/build/webpack/**/*',
        './node_modules/next/dist/build/babel/**/*',
        './node_modules/next/dist/compiled/babel/**/*',
        './node_modules/next/dist/server/typescript/**/*',
        './node_modules/next/dist/experimental/testmode/**/*',
        './.next-dev/**/*',
      ],
    },
    transpilePackages: ['motion'],
    webpack: (config, {dev}) => {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      if (dev && process.env.DISABLE_HMR === 'true') {
        config.watchOptions = {
          ignored: /.*/,
        };
      }
      return config;
    },
  };
}
