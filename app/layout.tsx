import type { Metadata, Viewport } from "next";
import { Inter, Outfit, Plus_Jakarta_Sans, Changa_One, Poppins } from "next/font/google";
import "./globals.css";
import { ThemeResetter } from "@/components/layout/ThemeResetter";
import { PerformanceRuntime } from "@/components/layout/PerformanceRuntime";
import { GooeyFilter } from "@/components/ui/GooeyToggle";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const changaOne = Changa_One({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-changa-one",
});

const poppins = Poppins({
  weight: ["400", "500", "600", "700", "800", "900"],
  subsets: ["latin"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "MultiChat - Live Streaming Dashboard",
  description:
    "Unified live streaming chat & moderation dashboard for YouTube, Twitch, and Kick.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: "#000000",
};

const getOrigin = (rawUrl?: string) => {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
};

const authSupabaseOrigin = getOrigin(
  process.env.NEXT_PUBLIC_AUTH_SUPABASE_URL || 'https://bwwdzkhtnaepamsfivds.supabase.co'
);
const supabaseOrigin = getOrigin(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ashezgjtjmtdchkrcuyx.supabase.co'
);

const PRE_PAINT_INIT_SCRIPT = `(function(){try{var d=document.documentElement;d.classList.add('dark');if(/(?:^|;\\s*)sb-[^=]+-auth-token=/.test(document.cookie)){d.classList.add('has-session');}var c=document.createElement('canvas');var gl=c.getContext('webgl2',{failIfMajorPerformanceCaveat:true})||c.getContext('webgl',{failIfMajorPerformanceCaveat:true});if(!gl){d.classList.add('no-gpu');return;}var ext=gl.getExtension('WEBGL_debug_renderer_info');if(ext){var r=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||'';if(/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver/i.test(r)){d.classList.add('no-gpu');}}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${inter.variable} ${outfit.variable} ${jakarta.variable} ${changaOne.variable} ${poppins.variable} h-full antialiased`}
    >
      <head>
        {authSupabaseOrigin && (
          <>
            <link rel="preconnect" href={authSupabaseOrigin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={authSupabaseOrigin} />
          </>
        )}
        {supabaseOrigin && (
          <>
            <link rel="preconnect" href={supabaseOrigin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={supabaseOrigin} />
          </>
        )}
        <link rel="preconnect" href="https://prod.spline.design" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://prod.spline.design" />
        <link rel="dns-prefetch" href="https://unpkg.com" />
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_INIT_SCRIPT }} />
      </head>
      <body
        className="font-inter bg-black text-white antialiased min-h-screen overflow-x-clip flex flex-col selection:bg-white/20 selection:text-white"
        suppressHydrationWarning
      >
        <PerformanceRuntime />
        <GooeyFilter />
        <ThemeResetter />
        {children}
      </body>
    </html>
  );
}
