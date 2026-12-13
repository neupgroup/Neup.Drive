'use client';

import {
  createContext,
  cloneElement,
  forwardRef,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactElement,
} from 'react';
import { Card as BaseCard, CardContent as BaseCardContent, CardFooter as BaseCardFooter, CardHeader as BaseCardHeader, CardTitle as BaseCardTitle, CardDescription as BaseCardDescription } from '@neup/components/ui/card';
import { cn } from '@neup/core/utils';

type CardPosition = 'first' | 'middle' | 'last' | 'standalone';
type CardGroupRecord = { id: string; element: HTMLDivElement; detached: boolean; visible: boolean };
type CardGroupContextValue = {
  register: (record: CardGroupRecord) => void;
  unregister: (id: string) => void;
  getPosition: (id: string) => { position: CardPosition; detached: boolean; gapAfter: number };
};

const CardGroupContext = createContext<CardGroupContextValue | null>(null);

// Group related cards and calculate the visual segments as card heights change.
export function CardGroup({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  const [records, setRecords] = useState<CardGroupRecord[]>([]);
  const register = useCallback((record: CardGroupRecord) => {
    setRecords((current) => {
      const previous = current.find((item) => item.id === record.id);
      if (previous?.element === record.element && previous.detached === record.detached && previous.visible === record.visible) return current;
      return [...current.filter((item) => item.id !== record.id), record];
    });
  }, []);
  const unregister = useCallback((id: string) => {
    setRecords((current) => current.filter((item) => item.id !== id));
  }, []);
  const orderedRecords = useMemo(() => records
    .filter((record) => record.visible && record.element.isConnected)
    .sort((first, second) => first.element.compareDocumentPosition(second.element) & 4 ? -1 : 1), [records]);
  const positions = useMemo(() => {
    const result = new Map<string, { position: CardPosition; detached: boolean; gapAfter: number }>();
    orderedRecords.forEach((record, index) => {
      if (record.detached) {
        result.set(record.id, { position: 'standalone', detached: true, gapAfter: index < orderedRecords.length - 1 ? 12 : 0 });
        return;
      }
      const previous = orderedRecords[index - 1];
      const next = orderedRecords[index + 1];
      const firstInSegment = !previous || previous.detached;
      const lastInSegment = !next || next.detached;
      result.set(record.id, {
        position: firstInSegment && lastInSegment ? 'standalone' : firstInSegment ? 'first' : lastInSegment ? 'last' : 'middle',
        detached: false,
        gapAfter: next ? (next.detached ? 12 : 4) : 0,
      });
    });
    return result;
  }, [orderedRecords]);
  const value = useMemo<CardGroupContextValue>(() => ({
    register,
    unregister,
    getPosition: (id) => positions.get(id) ?? { position: 'standalone', detached: false, gapAfter: 0 },
  }), [positions, register, unregister]);

  return (
    <CardGroupContext.Provider value={value}>
      <div {...props} className={cn('flex min-w-0 flex-col', className)} data-card-group>
        {children}
      </div>
    </CardGroupContext.Provider>
  );
}

// Measure a card and report whether its height exceeds the configured detachment threshold.
export function CardGroupItem({ children, className, ...props }: HTMLAttributes<HTMLDivElement> & { children: ReactElement }) {
  const context = useContext(CardGroupContext);
  const register = context?.register;
  const unregister = context?.unregister;
  const id = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const collapsedHeight = useRef<number | null>(null);
  const cardElement = children as ReactElement<HTMLAttributes<HTMLDivElement>>;
  const initialClassName = cardElement.props.className;
  const positionInfo = context?.getPosition(id) ?? { position: 'standalone' as CardPosition, detached: false, gapAfter: 0 };
  const radiusStyle = getCardGroupRadius(positionInfo.position);
  const gapAfter = positionInfo.gapAfter
    ? positionInfo.gapAfter === 12
      ? getCardGroupToken('--card-group-separation-gap', 12)
      : getCardGroupToken('--card-group-gap', 4)
    : 0;
  const childStyle = cardElement.props.style;
  const child = cloneElement(cardElement, {
    style: {
      ...childStyle,
      ...radiusStyle,
      border: 'none',
      outline: 'none',
      boxShadow: 'none',
      backgroundColor: 'hsl(var(--card))',
      transition: 'border-radius var(--card-group-motion-duration, 400ms) var(--card-group-motion-easing, cubic-bezier(0.22, 1, 0.36, 1)), background-color 200ms ease',
    },
  });

  useLayoutEffect(() => {
    const element = wrapperRef.current;
    if (!register || !unregister || !element) return;
    const reportSize = () => {
      const height = element.getBoundingClientRect().height;
      const visible = height > 0;
      if (!visible) {
        register({ id, element, detached: false, visible: false });
        return;
      }
      if (collapsedHeight.current === null) collapsedHeight.current = height;
      const threshold = getCardGroupToken('--card-group-expansion-threshold', 2);
      register({ id, element, detached: height > collapsedHeight.current * threshold, visible: true });
    };
    const observer = new ResizeObserver(reportSize);
    observer.observe(element);
    reportSize();
    return () => {
      observer.disconnect();
      unregister(id);
    };
  }, [id, register, unregister]);

  return (
    <div
      {...props}
      ref={wrapperRef}
      className={cn('min-w-0 w-full', className)}
      data-card-group-item
      data-card-position={positionInfo.position}
      data-card-detached={positionInfo.detached || undefined}
      style={{
        ...props.style,
        marginBottom: gapAfter || undefined,
        transition: 'margin-bottom var(--card-group-motion-duration, 400ms) var(--card-group-motion-easing, cubic-bezier(0.22, 1, 0.36, 1))',
      }}
    >
      {child}
    </div>
  );
}

// Render the shared Neup card surface as an adaptive card-group item.
export const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function Card(props, ref) {
  return <CardGroupItem><BaseCard {...props} ref={ref} /></CardGroupItem>;
});

// Use the guide's 16px padding for card headers unless a card specifies a custom layout.
export const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardHeader({ className, ...props }, ref) {
  return <BaseCardHeader {...props} ref={ref} className={cn('p-[var(--card-group-padding,16px)]', className)} />;
});

// Use the guide's 16px padding for card content while preserving caller overrides.
export const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardContent({ className, ...props }, ref) {
  return <BaseCardContent {...props} ref={ref} className={cn('p-[var(--card-group-padding,16px)] pt-0', className)} />;
});

// Use the guide's 16px padding for card footers while preserving caller overrides.
export const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardFooter({ className, ...props }, ref) {
  return <BaseCardFooter {...props} ref={ref} className={cn('p-[var(--card-group-padding,16px)] pt-0', className)} />;
});

// Re-export the shared card labels used by application pages.
export const CardTitle = BaseCardTitle;
export const CardDescription = BaseCardDescription;

// Select the rounded corner shape for the card's current segment position.
function getCardGroupRadius(position: CardPosition) {
  const outer = 'var(--card-group-radius-outer, 24px)';
  const inner = 'var(--card-group-radius-inner, 6px)';
  const topLeft = position === 'middle' || position === 'last' ? inner : outer;
  const topRight = position === 'middle' || position === 'last' ? inner : outer;
  const bottomRight = position === 'middle' || position === 'first' ? inner : outer;
  const bottomLeft = position === 'middle' || position === 'first' ? inner : outer;
  return { borderRadius: `${topLeft} ${topRight} ${bottomRight} ${bottomLeft}` };
}

// Read a numeric design token with a safe fallback for server rendering.
function getCardGroupToken(name: string, fallback: number) {
  if (typeof window === 'undefined') return fallback;
  const value = Number.parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}
