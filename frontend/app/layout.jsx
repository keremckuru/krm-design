import "./globals.css";
import { ImageLoadingStatus } from '@/components/image-loading-status';
import { MotionPreferences } from '@/components/motion-preferences';
import { cookies } from 'next/headers';
import { Preferences } from '@/components/preferences';
import { locales } from '@/lib/translations';
import { CustomCursor } from '@/components/cursor';
import { SecretClubProvider } from '@/components/secret-club-provider';
import './polish.css';
import './refinement.css';
import {dayColorStyles} from '@/lib/day-color';
import { ProjectTransitionProvider } from '@/components/creative/transition-provider';
import { Outfit } from 'next/font/google';

const outfit = Outfit({
    subsets: ['latin'],
    variable: '--font-sans',
    display: 'swap',
});

export const metadata = {
    metadataBase: new URL('https://krmdesign.co'),
    title: "KRM Design — Football, Reframed",
    description: "Independent football kit design and visual direction by Kerem Can Kuru.",
    openGraph: {
        title: "KRM Design — Football, Reframed",
        description: "Independent football kit design and visual direction by Kerem Can Kuru.",
        url: 'https://krmdesign.co',
        siteName: 'KRM Design',
        images: [
            {
                url: '/krmIconDarkMode.png',
                width: 800,
                height: 800,
            }
        ],
        locale: 'en_US',
        type: 'website',
    },
    twitter: {
        card: 'summary_large_image',
        title: 'KRM Design',
        description: 'Football, Reframed.',
    },
    icons: [
        { media: '(prefers-color-scheme: light)', url: '/krmIconLightMode.png', href: '/krmIconLightMode.png' },
        { media: '(prefers-color-scheme: dark)', url: '/krmIconDarkMode.png', href: '/krmIconDarkMode.png' }
    ],
};

export default async function RootLayout({ children }) {
    const jar = await cookies();
    const locale = (locales.some(([code]) => code === jar.get('krm-language')?.value) ? jar.get('krm-language').value : 'en');
    const cookieTheme = jar.get('krm-theme')?.value;
    const theme = cookieTheme === 'pantone' ? 'pantone' : (cookieTheme === 'dark' ? 'dark' : 'light');

    return (<html lang={locale} data-theme={theme} style={theme === 'pantone' ? dayColorStyles() : undefined}>
        <body className={`antialiased ${outfit.variable}`}>
            <Preferences initialLocale={locale} initialTheme={theme}>
                <MotionPreferences>
                <ImageLoadingStatus />
                <CustomCursor />
                <SecretClubProvider><ProjectTransitionProvider>{children}</ProjectTransitionProvider></SecretClubProvider>
                </MotionPreferences>
            </Preferences>
        </body>
    </html>);
}
