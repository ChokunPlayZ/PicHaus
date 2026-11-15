import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, createSSRApp, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import justifiedLayout from 'justified-layout'
import { useJustifiedLayout } from '../app/composables/useJustifiedLayout'

const renderer = createRenderer({
    createElement: () => ({}),
    createText: () => ({}),
    createComment: () => ({}),
    insert() {},
    remove() {},
    setText() {},
    setElementText() {},
    patchProp() {},
    parentNode: () => null,
    nextSibling: () => null,
})

const photos = Array.from({ length: 48 }, (_, index) => index % 3 === 0
    ? { width: 800, height: 1200 }
    : { width: 1200, height: 800 })
const aspectRatios = photos.map(photo => photo.width / photo.height)
const apps: ReturnType<typeof renderer.createApp>[] = []
let resize: () => void
let measure: (entries: { contentRect: { width: number } }[]) => void
let disconnect: ReturnType<typeof vi.fn>

function mountLayout(viewportWidth: number, containerWidth: number, scaleToViewport = false) {
    window.innerWidth = viewportWidth
    let layout!: ReturnType<typeof useJustifiedLayout>
    const app = renderer.createApp({
        setup() {
            layout = useJustifiedLayout(ref(photos), { scaleToViewport })
            return () => h('div', { ref: layout.containerRef })
        },
    })
    apps.push(app)
    app.mount({})
    return nextTick().then(() => {
        measure([{ contentRect: { width: containerWidth } }])
        return layout
    })
}

function expectedLayout(width: number, rowHeight: number, spacing: number) {
    return justifiedLayout(aspectRatios, {
        targetRowHeight: rowHeight,
        containerWidth: width,
        boxSpacing: spacing,
        containerPadding: 0,
        targetRowHeightTolerance: 0.1,
    })
}

beforeEach(() => {
    disconnect = vi.fn()
    vi.stubGlobal('window', {
        innerWidth: 1920,
        addEventListener: vi.fn((_event, callback) => { resize = callback }),
        removeEventListener: vi.fn(),
    })
    vi.stubGlobal('ResizeObserver', class {
        constructor(callback: typeof measure) { measure = callback }
        observe() {}
        disconnect = disconnect
    })
})

afterEach(() => {
    apps.splice(0).forEach(app => app.unmount())
    vi.unstubAllGlobals()
})

describe('shared gallery display scaling', () => {
    it.each([
        [1920, 1856, 180, 12],
        [2560, 2496, 240, 16],
        [3840, 3776, 360, 24],
        [5120, 5056, 480, 32],
    ])('scales photos and gaps at a %ipx viewport', async (viewport, width, rowHeight, spacing) => {
        const { picturesLayout } = await mountLayout(viewport, width, true)
        const expected = expectedLayout(width, rowHeight, spacing)
        expect(picturesLayout.value!.containerHeight).toBeCloseTo(expected.containerHeight)
        expected.boxes.forEach((box, index) => {
            expect(picturesLayout.value!.getPosition(index)).toEqual({
                top: box.top, left: box.left, width: box.width, height: box.height,
            })
            expect(box.left + box.width).toBeLessThanOrEqual(width + 0.01)
            expect(box.width / box.height).toBeCloseTo(aspectRatios[index]!)
        })
    })

    it.each([
        [375, 343, 120, 8],
        [639, 607, 120, 8],
        [640, 592, 180, 12],
        [1024, 960, 180, 12],
        [1440, 1376, 180, 12],
    ])('preserves the existing layout below 1080p (%ipx)', async (viewport, width, rowHeight, spacing) => {
        const { picturesLayout } = await mountLayout(viewport, width, true)
        const expected = expectedLayout(width, rowHeight, spacing)
        expect(picturesLayout.value!.getPosition(0).height).toBeCloseTo(expected.boxes[0]!.height)
        expect(picturesLayout.value!.containerHeight).toBeCloseTo(expected.containerHeight)
    })

    it('keeps other galleries at their existing size unless scaling is enabled', async () => {
        const { picturesLayout } = await mountLayout(3840, 3776)
        const expected = expectedLayout(3776, 180, 12)
        expect(picturesLayout.value!.containerHeight).toBeCloseTo(expected.containerHeight)
    })

    it('updates on window resize even when the container width stays the same', async () => {
        const { picturesLayout } = await mountLayout(1920, 1200, true)
        const originalHeight = picturesLayout.value!.getPosition(0).height
        window.innerWidth = 3840
        resize()
        expect(picturesLayout.value!.getPosition(0).height).toBeGreaterThan(originalHeight)
        expect(picturesLayout.value!.containerHeight).toBeCloseTo(expectedLayout(1200, 360, 24).containerHeight)

        window.innerWidth = 375
        resize()
        measure([{ contentRect: { width: 343 } }])
        expect(picturesLayout.value!.containerHeight).toBeCloseTo(expectedLayout(343, 120, 8).containerHeight)
    })

    it('does not base sizing on the display pixel density', async () => {
        Object.assign(window, { devicePixelRatio: 2, screen: { width: 3840, height: 2160 } })
        const { picturesLayout } = await mountLayout(1920, 1856, true)
        expect(picturesLayout.value!.containerHeight).toBeCloseTo(expectedLayout(1856, 180, 12).containerHeight)
    })

    it('re-measures containers when switching views and cleans up on unmount', async () => {
        const { containerRef, picturesLayout } = await mountLayout(3840, 3776, true)
        containerRef.value = null
        await nextTick()
        expect(disconnect).toHaveBeenCalledOnce()
        containerRef.value = {} as HTMLElement
        await nextTick()
        measure([{ contentRect: { width: 3600 } }])
        expect(picturesLayout.value!.containerHeight).toBeCloseTo(expectedLayout(3600, 360, 24).containerHeight)
        apps.pop()!.unmount()
        expect(disconnect).toHaveBeenCalledTimes(2)
        expect(window.removeEventListener).toHaveBeenCalledWith('resize', resize)
    })

    it('handles empty galleries without a browser during server rendering', async () => {
        vi.stubGlobal('window', undefined)
        let layout!: ReturnType<typeof useJustifiedLayout>
        const app = createSSRApp({
            setup() {
                layout = useJustifiedLayout(ref([]), { scaleToViewport: true })
                return () => h('div')
            },
        })
        await renderToString(app)
        expect(layout.picturesLayout.value).toBeNull()
    })
})
