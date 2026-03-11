import React, { useEffect, useRef, useState } from "react";
import { View, Image, ScrollView, StyleSheet, Dimensions } from "react-native";
import {
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "../firebaseConfig";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type PromoBanner = {
  id: string;
  imageUrl: string;
  order: number;
};

const HomePromoBanners: React.FC = () => {
  const scrollRef = useRef<ScrollView | null>(null);
  const [banners, setBanners] = useState<PromoBanner[]>([]);
  const [index, setIndex] = useState(0);

  // 🔥 Fetch active banners from Firestore
  useEffect(() => {
    const q = query(
      collection(db, "banners"),
      where("active", "==", true),
      orderBy("order", "asc")
    );

    const unsub = onSnapshot(q, (snap) => {
      const list: PromoBanner[] = snap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as any),
      }));
      setBanners(list);
    });

    return () => unsub();
  }, []);

  // 🔄 Auto scroll every 4 seconds
  useEffect(() => {
    if (banners.length <= 1) return;

    const timer = setInterval(() => {
      const nextIndex = (index + 1) % banners.length;
      scrollRef.current?.scrollTo({
        x: nextIndex * SCREEN_WIDTH,
        animated: true,
      });
      setIndex(nextIndex);
    }, 4000);

    return () => clearInterval(timer);
  }, [index, banners.length]);

  const handleMomentumEnd = (e: any) => {
    const newIndex = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setIndex(newIndex);
  };

  // 🚫 No banners → show nothing (clean UI)
  if (banners.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
      >
        {banners.map((banner) => (
          <View key={banner.id} style={styles.page}>
            <Image
              source={{ uri: banner.imageUrl }}
              style={styles.image}
              resizeMode="cover"
            />
          </View>
        ))}
      </ScrollView>

      {/* Dots Indicator */}
      <View style={styles.dotsRow}>
        {banners.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>
    </View>
  );
};

export default HomePromoBanners;

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 10,
    marginBottom: 6,
  },
  page: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 16,
  },
  image: {
    width: "100%",
    height: 160,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FED7AA",
    marginHorizontal: 4,
  },
  dotActive: {
    width: 20,
    backgroundColor: "#F97316",
  },
});
