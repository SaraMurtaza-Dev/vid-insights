import { NextResponse } from "next/server";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { url } = body;

        if (!url) {
            return NextResponse.json(
                { error: "URL is required" },
                { status: 400 }
            );
        }

        // Proxy the request to the FastAPI streaming endpoint
        const apiBaseUrl = (process.env.API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
        const backendUrl = `${apiBaseUrl}/api/analyze/stream`;

        console.log(`Proxying streaming request to: ${backendUrl}`);

        const response = await fetch(backendUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ url }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => null);
            const errorMessage = errorData?.detail || response.statusText;
            console.error(`Backend error (${response.status}):`, errorData || response.statusText);

            return NextResponse.json(
                { error: `Backend error: ${errorMessage}` },
                { status: response.status }
            );
        }

        return new Response(response.body, {
            status: 200,
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
                "Cache-Control": "no-cache, no-transform",
            },
        });

    } catch (error) {
        console.error("Error in /api/analyze:", error);
        const apiBaseUrl = (process.env.API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
        return NextResponse.json(
            { error: `Internal Server Error. Is the backend running at ${apiBaseUrl}?` },
            { status: 500 }
        );
    }
}
