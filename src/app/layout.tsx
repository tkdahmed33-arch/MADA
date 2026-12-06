import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "أتيليه الموارد البشرية | لوحة إدارة الفريق",
  description:
    "منصة موارد بشرية حديثة لإدارة الموظفين، الصلاحيات، الهيكل الإداري، واستيراد بيانات Excel بدقة وسلاسة.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('hr_atelier_theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}`,
          }}
        />
        <div className="film-grain" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
