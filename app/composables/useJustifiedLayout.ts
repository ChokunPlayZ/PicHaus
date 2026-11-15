import justifiedLayout from 'justified-layout'
import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue'

interface PhotoDimensions {
    width?: number | null
    height?: number | null
}

interface JustifiedLayoutOptions {
    scaleToViewport?: boolean
}

const BASELINE_VIEWPORT_WIDTH = 1920

export function useJustifiedLayout(photos: Ref<PhotoDimensions[]>, options: JustifiedLayoutOptions = {}) {
    const containerRef = ref<HTMLElement | null>(null)
    const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1232)
    const containerWidth = ref(viewportWidth.value - 32)

    const updateViewportWidth = () => {
        viewportWidth.value = window.innerWidth
    }

    onMounted(() => {
        updateViewportWidth()
        window.addEventListener('resize', updateViewportWidth)
    })

    const picturesLayout = computed(() => {
        if (!photos.value.length) return null

        const isMobile = viewportWidth.value < 640
        // Use CSS viewport pixels, not physical screen pixels, so browser zoom,
        // Retina displays, and windowed browsing keep their expected sizing.
        const scale = options.scaleToViewport && !isMobile
            ? Math.max(1, viewportWidth.value / BASELINE_VIEWPORT_WIDTH)
            : 1
        const layout = justifiedLayout(
            photos.value.map(p => (p.width || 1) / (p.height || 1)),
            {
                targetRowHeight: isMobile ? 120 : 180 * scale,
                containerWidth: containerWidth.value,
                boxSpacing: isMobile ? 8 : 12 * scale,
                containerPadding: 0,
                targetRowHeightTolerance: 0.1,
            },
        )

        return {
            containerHeight: layout.containerHeight,
            getPosition(index: number) {
                const box = layout.boxes[index]
                return box
                    ? { top: box.top, left: box.left, width: box.width, height: box.height }
                    : { top: 0, left: 0, width: 0, height: 0 }
            },
        }
    })

    let resizeObserver: ResizeObserver | null = null

    watch(containerRef, (el) => {
        resizeObserver?.disconnect()
        resizeObserver = null
        if (el) {
            resizeObserver = new ResizeObserver(entries => {
                const width = entries[0]?.contentRect.width
                if (width && width > 0) containerWidth.value = width
            })
            resizeObserver.observe(el)
        }
    })

    onUnmounted(() => {
        resizeObserver?.disconnect()
        window.removeEventListener('resize', updateViewportWidth)
    })

    return { containerRef, picturesLayout }
}
