/** @type {import('next').NextConfig} */
const nextConfig = {
  // react-leaflet v4 は React 18 のStrict Modeで二重マウントするとLeafletが
  // "Map container is already initialized" を投げるため、開発時のみ無効化する。
  reactStrictMode: false,
};

export default nextConfig;
