import "./globals.css";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#09090d",
};

export const metadata = {
  metadataBase: new URL("https://aahana-ai.vercel.app"),
  title: "Aahana — Think beyond",
  description: "A general-purpose AI workspace to solve, create, write, build and improve.",
  verification: {
    google: "YN5l-kLT45NzauVaP1MQTqf8MizfuZMGWbqvoiMAWgs",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
