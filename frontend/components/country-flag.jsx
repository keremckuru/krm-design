'use client';
import { useEffect, useRef, useState } from 'react';

export function CountryFlag({ iso }) {
    const [failed, setFailed] = useState(false);
    const image = useRef(null);
    useEffect(() => {
        // A cached/SSR failure can finish before React attaches onError.
        if (image.current?.complete && !image.current.naturalWidth) setFailed(true);
    }, []);
    return <span className="country-flag" aria-hidden="true">
        {failed ? iso.toUpperCase() : <img ref={image} src={`https://flagcdn.com/h40/${iso}.png`} width={44} height={30} alt="" onError={() => setFailed(true)} />}
    </span>;
}
