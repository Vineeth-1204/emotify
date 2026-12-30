import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

/** A rounded box whose corners ease into the sides, the same on iOS, Android and web. */
export function squircle(w: number, h: number, r = 56) {
  const k = r * 0.08;
  return `M0 ${r}C0 ${k} ${k} 0 ${r} 0H${w - r}C${w - k} 0 ${w} ${k} ${w} ${r}V${h - r}C${w} ${h - k} ${w - k} ${h} ${w - r} ${h}H${r}C${k} ${h} 0 ${h - k} 0 ${h - r}Z`;
}

/** Leaves top left, a little sunburst top right, soft hills low down. Purely decorative.
 *  Turn the corner pieces off (or move the sunburst down) where a screen needs that space. */
export function Decor({ width, leaves = true, sunburst = true, sunTop = 4, leafScale = 1, mirror = false }: { width: number; leaves?: boolean; sunburst?: boolean; sunTop?: number; leafScale?: number; mirror?: boolean }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden>
      {leaves && (
        <Svg width={110 * leafScale} height={150 * leafScale} viewBox="0 0 110 150" style={mirror ? { position: "absolute", top: 0, right: 0, transform: [{ scaleX: -1 }] } : { position: "absolute", top: 0, left: 0 }}>
          <Path d="M0 0H62C100 10 104 56 74 74C48 90 40 124 0 132Z" fill="#E7EFE2" />
          <Path d="M2 116C24 96 40 68 46 34" stroke="#6F8A66" strokeWidth={2} fill="none" />
          <Path d="M45 40c-4-14 4-26 18-30 3 14-5 28-18 30zM39 62c14-12 30-12 40-2-12 10-28 12-40 2zM36 66c-18 0-28-10-30-24 16 0 28 9 30 24zM24 90c12-12 28-13 38-4-11 10-26 13-38 4z" fill="#8FAE83" />
        </Svg>
      )}
      {sunburst && (
        <Svg width={90} height={120} style={{ position: "absolute", top: sunTop, left: width - 90 }}>
          <Circle cx={100} cy={74} r={40} fill="#FDE8DC" />
          <Path d="M30 34l10 12M48 22l4 16M70 18l-3 16" stroke="#F2A93B" strokeWidth={4} strokeLinecap="round" />
        </Svg>
      )}
      <Svg width={width} height={220} viewBox="0 0 375 220" preserveAspectRatio="none" style={{ position: "absolute", bottom: 0 }}>
        <Path d="M375 40C320 44 292 92 296 140c3 40-20 62-50 80h129Z" fill="#FCEBC0" opacity={0.7} />
        <Path d="M0 96C38 100 60 130 52 164c-6 26-24 40-52 42Z" fill="#E7EFE2" />
      </Svg>
    </View>
  );
}
