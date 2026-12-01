/** Types for the procedural bag viewer (viewer3d.js). */
export class BagViewer {
    constructor(container: HTMLElement, config: unknown, labels?: { exterior?: string; interior?: string });
    readonly isInside: boolean;
    addEventListener(type: 'viewchange', listener: (event: { inside: boolean }) => void): void;
    rotate(horizontalRadians: number, verticalRadians: number): void;
    setAutoRotate(enabled: boolean): void;
    setActive(active: boolean): void;
    setInside(inside: boolean, options?: { animate?: boolean }): void;
    reset(): void;
    dispose(): void;
}
