import {siteSettings} from '@/lib/store';
import SeasonalExperience from '@/components/seasonal-experience';
import VisitorTracker from '@/components/visitor-tracker';
import "./globals.css";
import { ImageLoadingStatus } from '@/components/image-loading-status';
import { MotionPreferences } from '@/components/motion-preferences';
import { cookies } from 'next/headers';
import { Preferences } from '@/components/preferences';
import { locales } from '@/lib/translations';
import {textDirection} from '@/lib/locale-registry';
import './expanded-locales.css';
import { CustomCursor } from '@/components/cursor';
import { SecretClubProvider } from '@/components/secret-club-provider';
import './polish.css';
import './refinement.css';
import './localization-layout.css';
import './quiet-interactions.css';
import './mobile-touch.css';
import './editorial-typography.css';
import {dayColorStyles} from '@/lib/day-color';
import { Outfit } from 'next/font/google';

const outfit = Outfit({
    subsets: ['latin'],
    variable: '--font-sans',
    display: 'swap',
});

// Leave headroom for the bounded public cold-start read on Vercel Fluid Compute.
// Confirm the deployment project's function-duration entitlement before release.
export const maxDuration = 90;

export const metadata = {
    metadataBase: new URL('https://krmdesign.vercel.app'),
    title: "KRM Design — Football, Reframed",
    description: "Independent football kit design and visual direction by Kerem Can Kuru.",
    openGraph: {
        title: "KRM Design — Football, Reframed",
        description: "Independent football kit design and visual direction by Kerem Can Kuru.",
        url: 'https://krmdesign.vercel.app',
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
    const seasonalSettings=await siteSettings().then(s=>s.seasonal).catch(()=>undefined);
    const locale = (locales.some(([code]) => code === jar.get('krm-language')?.value) ? jar.get('krm-language').value : 'en');
    const cookieTheme = jar.get('krm-theme')?.value;
    const theme = cookieTheme === 'pantone' ? 'pantone' : (cookieTheme === 'dark' ? 'dark' : 'light');

    return (<html lang={locale} dir={textDirection(locale)} data-theme={theme} style={theme === 'pantone' ? dayColorStyles() : undefined}>
        <body className={`antialiased ${outfit.variable}`}>
            <Preferences initialLocale={locale} initialTheme={theme}>
                <MotionPreferences>
                <ImageLoadingStatus />
                <SeasonalExperience mode={process.env.KRM_SEASON_MODE || 'auto'} configuration={seasonalSettings}/>
                <VisitorTracker enabled={process.env.ANALYTICS_ENABLED==='true'&&!jar.has('krm-session')}/>
                <CustomCursor />
                <SecretClubProvider>{children}</SecretClubProvider>
                </MotionPreferences>
            </Preferences>
        </body>
    </html>);
}
