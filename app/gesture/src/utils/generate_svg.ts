interface SVGOptions {
    width?: number;
    height?: number;
    fontFamily?: string;
}

interface ColorPalette {
    bgColor1: string;
    bgColor2: string;
    accentColor1: string;
    accentColor2: string;
    textColor: string;
}

type PatternType = 0 | 1 | 2 | 3;

/**
 * Generates an abstract SVG image with random soft colors and patterns
 * @param text1 - First text parameter (displayed prominently)
 * @param text2 - Second text parameter (displayed as subtitle)
 * @param options - Optional configuration for dimensions and styling
 * @returns SVG string
 */
export function generateAbstractSVG(
    text1: string,
    text2: string,
    options: SVGOptions = {}
): string {
    const {
        width = 800,
        height = 600,
        fontFamily = "system-ui, -apple-system, sans-serif"
    } = options;

    // Helper: Generate random soft pastel color
    function getSoftColor(): string {
        const hue: number = Math.floor(Math.random() * 360);
        const saturation: number = 40 + Math.floor(Math.random() * 30); // 40-70%
        const lightness: number = 75 + Math.floor(Math.random() * 15); // 75-90%
        return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    }

    // Helper: Generate darker version for text
    function getDarkColor(): string {
        const hue: number = Math.floor(Math.random() * 360);
        const saturation: number = 50 + Math.floor(Math.random() * 30);
        const lightness: number = 25 + Math.floor(Math.random() * 20); // 25-45%
        return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    }

    // Helper: Random number between min and max
    function random(min: number, max: number): number {
        return Math.random() * (max - min) + min;
    }

    // Generate color palette
    const palette: ColorPalette = {
        bgColor1: getSoftColor(),
        bgColor2: getSoftColor(),
        accentColor1: getSoftColor(),
        accentColor2: getSoftColor(),
        textColor: getDarkColor()
    };

    // Random pattern type: 0=circles, 1=lines, 2=blobs, 3=geometric
    const patternType: PatternType = Math.floor(Math.random() * 4) as PatternType;

    let patternElements: string = '';

    // Generate abstract pattern based on type
    if (patternType === 0) {
        // Organic circles
        for (let i = 0; i < 15; i++) {
            const cx: number = random(0, width);
            const cy: number = random(0, height);
            const r: number = random(20, 120);
            const opacity: number = random(0.1, 0.4);
            const fill: string = Math.random() > 0.5 ? palette.accentColor1 : palette.accentColor2;
            patternElements += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;
        }
    } else if (patternType === 1) {
        // Flowing lines
        for (let i = 0; i < 12; i++) {
            const x1: number = random(0, width);
            const y1: number = random(0, height);
            const x2: number = random(0, width);
            const y2: number = random(0, height);
            const strokeWidth: number = random(1, 4);
            const opacity: number = random(0.2, 0.6);
            const stroke: string = Math.random() > 0.5 ? palette.accentColor1 : palette.accentColor2;
            patternElements += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="${opacity}" stroke-linecap="round"/>`;
        }
    } else if (patternType === 2) {
        // Organic blobs (paths)
        for (let i = 0; i < 8; i++) {
            const cx: number = random(100, width - 100);
            const cy: number = random(100, height - 100);
            const size: number = random(50, 150);
            const opacity: number = random(0.15, 0.35);
            const fill: string = Math.random() > 0.5 ? palette.accentColor1 : palette.accentColor2;

            // Create organic blob path
            const path: string = `
                M ${cx} ${cy - size}
                Q ${cx + size} ${cy - size} ${cx + size} ${cy}
                Q ${cx + size} ${cy + size} ${cx} ${cy + size}
                Q ${cx - size} ${cy + size} ${cx - size} ${cy}
                Q ${cx - size} ${cy - size} ${cx} ${cy - size}
                Z
            `;
            patternElements += `<path d="${path}" fill="${fill}" opacity="${opacity}"/>`;
        }
    } else {
        // Geometric triangles
        for (let i = 0; i < 10; i++) {
            const x: number = random(0, width);
            const y: number = random(0, height);
            const size: number = random(30, 100);
            const opacity: number = random(0.1, 0.3);
            const fill: string = Math.random() > 0.5 ? palette.accentColor1 : palette.accentColor2;

            const points: string = `
                ${x},${y}
                ${x + size},${y + random(-30, 30)}
                ${x + random(-30, 30)},${y + size}
            `;
            patternElements += `<polygon points="${points}" fill="${fill}" opacity="${opacity}"/>`;
        }
    }

    // Random rotation for text container
    const rotation: number = random(-3, 3);

    // Build the SVG
    const svg: string = `
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
        <linearGradient id="bgGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${palette.bgColor1};stop-opacity:1" />
            <stop offset="100%" style="stop-color:${palette.bgColor2};stop-opacity:1" />
        </linearGradient>
        <filter id="softGlow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
            </feMerge>
        </filter>
    </defs>

    <!-- Background -->
    <rect width="${width}" height="${height}" fill="url(#bgGradient)"/>

    <!-- Abstract Pattern Layer -->
    <g filter="url(#softGlow)">
        ${patternElements}
    </g>

    <!-- Subtle overlay for better text readability -->
    <rect width="${width}" height="${height}" fill="white" opacity="0.1"/>

    <!-- Centered Text Container -->
    <g transform="translate(${width/2}, ${height/2}) rotate(${rotation})">
        <!-- Decorative frame -->
        <rect x="-220" y="-80" width="440" height="160" rx="20"
              fill="white" opacity="0.7"
              stroke="${palette.textColor}" stroke-width="2" stroke-opacity="0.3"/>

        <!-- Main text -->
        <text x="0" y="-10"
              font-family="${fontFamily}"
              font-size="48"
              font-weight="700"
              fill="${palette.textColor}"
              text-anchor="middle"
              dominant-baseline="middle"
              style="letter-spacing: 2px;">
            ${text1}
        </text>

        <!-- Divider line -->
        <line x1="-100" y1="15" x2="100" y2="15"
              stroke="${palette.textColor}"
              stroke-width="2"
              opacity="0.5"
              stroke-linecap="round"/>

        <!-- Subtitle text -->
        <text x="0" y="45"
              font-family="${fontFamily}"
              font-size="24"
              font-weight="400"
              fill="${palette.textColor}"
              text-anchor="middle"
              dominant-baseline="middle"
              opacity="0.8"
              style="letter-spacing: 1px;">
            ${text2}
        </text>
    </g>

    <!-- Corner decorations -->
    <circle cx="40" cy="40" r="8" fill="${palette.accentColor1}" opacity="0.6"/>
    <circle cx="${width - 40}" cy="40" r="8" fill="${palette.accentColor2}" opacity="0.6"/>
    <circle cx="40" cy="${height - 40}" r="8" fill="${palette.accentColor2}" opacity="0.6"/>
    <circle cx="${width - 40}" cy="${height - 40}" r="8" fill="${palette.accentColor1}" opacity="0.6"/>
</svg>`;

    return URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
}

// Example usage:
// const svgString = generateAbstractSVG("Hello", "World", { width: 800, height: 600 });
// const svgString = generateAbstractSVG("TypeScript", "Rocks", { fontFamily: "Arial, sans-serif" });

// To render in React:
// <div dangerouslySetInnerHTML={{ __html: generateAbstractSVG("Title", "Subtitle") }} />

// To download:
// const blob = new Blob([svgString], { type: 'image/svg+xml' });
// const url = URL.createObjectURL(blob);
