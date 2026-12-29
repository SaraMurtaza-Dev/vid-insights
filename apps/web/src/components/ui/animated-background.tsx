"use client";

import { useEffect, useRef } from "react";

export function AnimatedBackground() {
    return (
        <div className="fixed inset-0 -z-50 overflow-hidden bg-black">
            <div className="absolute -top-[40%] -left-[20%] h-[80vh] w-[80vw] rounded-full bg-purple-900/20 blur-[120px] animate-blob mix-blend-screen filter" />
            <div className="absolute top-[20%] -right-[20%] h-[80vh] w-[80vw] rounded-full bg-indigo-900/20 blur-[120px] animate-blob animation-delay-2000 mix-blend-screen filter" />
            <div className="absolute -bottom-[40%] left-[20%] h-[80vh] w-[80vw] rounded-full bg-blue-900/20 blur-[120px] animate-blob animation-delay-4000 mix-blend-screen filter" />
            <div className="absolute inset-0 bg-[url('/noise.png')] opacity-[0.03] mix-blend-overlay" />
        </div>
    );
}
