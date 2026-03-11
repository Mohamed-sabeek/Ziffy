import React, { useRef, useEffect } from "react";
import { ScrollView, useWindowDimensions } from "react-native";

export default function SwipeCartContainer({ index, onChange, children }: any) {
  const ref = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();

  const scrollTo = (i: number) => {
    ref.current?.scrollTo({ x: i * width, animated: true });
  };

  useEffect(() => {
    scrollTo(index);
  }, [index, width]); // 👈 width added

  return (
    <ScrollView
      ref={ref}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={(e) => {
        const i = Math.round(e.nativeEvent.contentOffset.x / width);
        onChange(i);
      }}
    >
      {children}
    </ScrollView>
  );
}
