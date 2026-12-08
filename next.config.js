/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "globe.gl", 
    "three-globe", 
    "three", 
    "@deriv-com/smartcharts-champion", 
    "@deriv-com/quill-ui"
  ],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'media.marketmaker.cc',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.stonex.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'mdb.ad-hoc-news.de',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'g.foolcdn.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'goldbroker.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn-sw.spidersweb.pl',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'media.licdn.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.observatoire-e-commerce-francais.fr',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'netzbh.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

module.exports = nextConfig;