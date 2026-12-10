/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {},
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'fecy.co.ke' },
      { protocol: 'https', hostname: '**.fecy.co.ke' },
    ],
  },
  // webpack config retained for compatibility when building without Turbopack
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        dns:           false,
        net:           false,
        tls:           false,
        fs:            false,
        child_process: false,
      }
    }
    return config
  },
}

export default nextConfig
