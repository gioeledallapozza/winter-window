import { useEffect, useState } from 'react'

type ModelCredit = {
    title: string
    author: string
    license?: string
    url: string
}

const MODEL_CREDITS: ModelCredit[] = [
    { title: 'Milk and Cookies for Santa', author: 'David Henson', license: 'CC BY 4.0', url: 'https://skfb.ly/oqTSx' },
    { title: 'Christmas Stocking', author: 'Duznot', license: 'CC BY 4.0', url: 'https://skfb.ly/6WFtX' },
    { title: 'Wall Shelf with Clutter', author: 'anaamxria', license: 'Sketchfab Free Standard', url: 'https://sketchfab.com/3d-models/wall-shelf-with-clutter-70083076dd084479a402fbf75faf27cd' },
    { title: 'Sofa 02', author: 'Kirill Sannikov', license: 'CC0', url: 'https://polyhaven.com/a/sofa_02' },
    { title: 'Chinese Console Table', author: 'Kirill Sannikov', license: 'CC0', url: 'https://polyhaven.com/a/chinese_console_table' },
    { title: 'Chess Set', author: 'Riley Queen', license: 'CC0', url: 'https://polyhaven.com/a/chess_set' },
    { title: 'Fancy Picture Frame 01', author: 'Rob Tuytel, Rico Cilliers', license: 'CC0', url: 'https://polyhaven.com/a/fancy_picture_frame_01' },
    { title: 'Wicker Basket 01', author: 'Kuutti Siitonen', license: 'CC0', url: 'https://polyhaven.com/a/wicker_basket_01' },
]

// Function to retrive if there is a pointer (desktop) or not
function getHasFinePointer(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return false
    }
    return window.matchMedia('(pointer: fine)').matches
}

export function Overlay()
{
    const [hintVisible, setHintVisible] = useState(true)
    const [creditsOpen, setCreditsOpen] = useState(false)
    const [hasFinePointer, setHasFinePointer] = useState(getHasFinePointer)

    // Tracks pointer precision (e.g. desktop mouse vs. touch/hybrid devices)
    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return

        const mediaQuery = window.matchMedia('(pointer: fine)')
        const updatePointer = () => setHasFinePointer(mediaQuery.matches)

        updatePointer()
        mediaQuery.addEventListener('change', updatePointer)

        return () => {
            mediaQuery.removeEventListener('change', updatePointer)
        }
    }, [])

    // Disappears upon the first touch/click anywhere on the window
    useEffect(() => {
        const hideHint = () => setHintVisible(false)
        window.addEventListener('pointerdown', hideHint, { once: true })

        return () => {
            window.removeEventListener('pointerdown', hideHint)
        }
    }, [])

    // Closes the modal with Escape
    useEffect(() => {
        if (!creditsOpen) return

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setCreditsOpen(false)
        }
        window.addEventListener('keydown', onKeyDown)

        return () => {
            window.removeEventListener('keydown', onKeyDown)
        }
    }, [creditsOpen])

    return (
        <>
            <div
                className={hintVisible ? 'overlay__hint' : 'overlay__hint overlay__hint--hidden'}
                aria-hidden={!hintVisible}
            >
                {hasFinePointer
                    ? 'Wipe to clear · Scroll to zoom · Right-drag to look'
                    : 'Wipe the glass'}
            </div>

            <button
                type="button"
                className="overlay__credits-btn"
                onClick={() => setCreditsOpen(true)}
                onPointerDown={(e) => e.stopPropagation()}
            >
                Credits
            </button>

            {creditsOpen && (
                <div
                    className="credits-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="credits-title"
                    onClick={() => setCreditsOpen(false)}
                    onPointerDown={(e) => e.stopPropagation()}
                >
                    <div className="credits-card" onClick={(e) => e.stopPropagation()}>
                        <div className="credits-card__header">
                            <h2 id="credits-title" className="credits-card__title">Credits</h2>
                            <button
                                type="button"
                                className="credits-card__close"
                                aria-label="Close credits"
                                onClick={() => setCreditsOpen(false)}
                            >
                                ×
                            </button>
                        </div>

                        <section className="credits-card__section">
                            <h3>3D Models</h3>
                            <ul className="credits-card__list">
                                {MODEL_CREDITS.map((item) => (
                                    <li key={item.url}>
                                        <a href={item.url} target="_blank" rel="noreferrer">
                                            {item.title}
                                        </a>
                                        <span>
                                            {' '}— {item.author}
                                            {item.license ? ` (${item.license})` : ''}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <p style={{ marginTop: '0.6rem', opacity: 0.75 }}>
                                Fireplace, grate, logs, window &amp; room modelled by Gioele Dalla Pozza.
                                Models were modified and their lighting baked into lightmaps.
                            </p>
                        </section>

                        <section className="credits-card__section">
                            <h3>Textures</h3>
                            <p>
                                <a href="https://polyhaven.com" target="_blank" rel="noreferrer">
                                    Poly Haven
                                </a>{' '}
                                (CC0)
                            </p>
                        </section>

                        <section className="credits-card__section">
                            <h3>AI Disclosure</h3>
                            <p>
                                AI tools were used as support for studying concepts, writing Blender
                                baking scripts, refactoring, and bugfixing/tuning.
                            </p>
                        </section>
                    </div>
                </div>
            )}
        </>
    )
}
