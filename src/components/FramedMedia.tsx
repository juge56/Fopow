/**
 * Places a photo or video inside a fixed-shape card the way the poster framed it:
 * either filling the card with a chosen part in view (fx/fy), or fitting the whole
 * thing with bars ("fit"). Works the same on phones and the web because it sizes
 * and offsets a plain box rather than relying on CSS object-position.
 */
import { useState, type ReactNode } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import type { MediaFrame } from '@/data/types';

/** Where the media box sits inside a W×H card for this frame. */
export function frameBox(W: number, H: number, f: MediaFrame) {
  const scale = f.fit ? Math.min(W / f.w, H / f.h) : Math.max(W / f.w, H / f.h);
  const width = f.w * scale, height = f.h * scale;
  // fit: centered with bars; fill: fx/fy choose which part of the overflow stays in view
  const fx = f.fit ? 0.5 : f.fx, fy = f.fit ? 0.5 : f.fy;
  return { left: (W - width) * fx, top: (H - height) * fy, width, height };
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function FramedMedia({ frame, children, onSize }: {
  frame?: MediaFrame;
  /** the photo or video, drawn to fill its box */
  children: ReactNode;
  /** reports the card size (the composer uses it to turn drags into fx/fy) */
  onSize?: (w: number, h: number) => void;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
    onSize?.(width, height);
  };
  const box = frame && frame.w > 0 && frame.h > 0 && size.w ? frameBox(size.w, size.h, frame) : null;
  return (
    <View style={[StyleSheet.absoluteFill, frame?.fit && styles.bars]} onLayout={onLayout} pointerEvents="box-none">
      <View style={box ? { position: 'absolute', ...box } : StyleSheet.absoluteFill} pointerEvents="none">{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { backgroundColor: '#000' },
});
