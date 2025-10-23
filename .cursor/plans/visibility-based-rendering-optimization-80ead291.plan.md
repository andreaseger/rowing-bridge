<!-- 80ead291-692a-4526-bab6-30bfcdc33fa7 1a1da8b9-b28b-4461-a286-829eb69b967d -->

# Visibility-based Rendering Optimization

## Overview

Add visibility detection to three chart components in `App.tsx` so they only render when visible in the viewport, improving performance during scrolling or when components are off-screen.

## Implementation Strategy

We'll create wrapper components that use the Intersection Observer API to detect visibility. These wrappers will only be used in `App.tsx`, leaving the original components unchanged for use elsewhere (like in `ReplayPage`).

## Steps

### 1. Create a reusable visibility detection hook

**File**: `/home/ane/code/rowing_brige/src/frontend/hooks/useIntersectionObserver.ts` (new file)

Create a custom hook that:

- Uses the Intersection Observer API
- Accepts a threshold parameter (default 0.1 for 10% visibility)
- Returns a ref and visibility state
- Cleans up observer on unmount

```typescript
export function useIntersectionObserver(threshold = 0.1) {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), {
      threshold,
    });
    // ... setup and cleanup
  }, [threshold]);

  return { ref: elementRef, isVisible };
}
```

### 2. Create visibility-aware wrapper components

**File**: `/home/ane/code/rowing_brige/src/App.tsx`

Add four inline wrapper components within `App.tsx`:

- `VisibleCircularDistanceGauge`: Wraps `CircularDistanceGauge`
- `VisibleTelemetryPanel`: Wraps `TelemetryPanel`
- `VisibleTelemetryChart`: Wraps `TelemetryChart`
- `VisibleForceCurveChart`: Wraps `ForceCurveChart`

Each wrapper will:

- Use the `useIntersectionObserver` hook
- Render a placeholder div with the same dimensions when not visible
- Render the actual component when visible (threshold 10%)
- Pass through all props to the wrapped component

### 3. Update component usage in App.tsx

**Lines**: 398-411 in `/home/ane/code/rowing_brige/src/App.tsx`

Replace:

```tsx
<TelemetryPanel data={values} />
<TelemetryChart ... />
<ForceCurveChart ... />
```

With:

```tsx
<VisibleTelemetryPanel data={values} />
<VisibleTelemetryChart ... />
<VisibleForceCurveChart ... />
```

### 4. Export the hook for reusability

**File**: `/home/ane/code/rowing_brige/src/frontend/hooks/index.ts`

Add export for the new hook so it can be used elsewhere if needed.

## Technical Notes

- The Intersection Observer API is well-supported in modern browsers
- 10% threshold means component renders when at least 10% is visible
- Original components remain unchanged and work normally in other contexts
- Placeholder divs maintain layout to prevent content shift
- No performance impact when components are visible

### To-dos

- [ ] Create useIntersectionObserver hook with 10% visibility threshold
- [ ] Create visibility-aware wrapper components in App.tsx for the three chart components
- [ ] Replace component usage in App.tsx dashboard section with wrapped versions
- [ ] Export the new hook from frontend/hooks/index.ts
