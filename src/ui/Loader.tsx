import * as THREE from 'three'
import { useEffect, useState } from "react";

export function Loader({ ready, onDone } : { ready: boolean, onDone: () => void })
{
    const [ progress, setProgress ] = useState(0) // 0..95 while loading
    const [ hiding, setHiding ] = useState(false)
    const displayProgress = ready ? 100 : progress

    // Hook the three.js global loading manager
    useEffect(() => {
        const prevOnProgress = THREE.DefaultLoadingManager.onProgress

        THREE.DefaultLoadingManager.onProgress = (url, loaded, total) => {
            prevOnProgress?.(url, loaded, total)

            if (total <= 0) return
            const next = Math.min(95, Math.round((loaded / total) * 100))
            setProgress((prev) => Math.max(prev, next))
        }

        return () => {
            THREE.DefaultLoadingManager.onProgress = prevOnProgress
        }
    }, [])

    // 100% -> brief pause -> fade-out CSS -> final callback
    useEffect(() => {
        if (!ready) return

        let doneTimer: number | undefined
        const hideTimer = window.setTimeout(() => {
            setHiding(true)
            doneTimer = window.setTimeout(() => {
                onDone()
            }, 900)
        }, 250)

        return () => {
            window.clearTimeout(hideTimer)
            if (doneTimer !== undefined) window.clearTimeout(doneTimer)
        }
    }, [ready, onDone])

    return (
        <div className={hiding ? 'loader loader--hidden' : 'loader'}>
            <div className="loader__glow" />

            <h1 className="loader__title">Winter Window</h1>

            <div className="loader__track">
                <div className="loader__bar" style={{ width: `${displayProgress}%` }} />
            </div>

            <span className="loader__percent">{displayProgress}%</span>
        </div>
    )
}