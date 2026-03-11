import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { db } from "../firebaseConfig";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
} from "firebase/firestore";

type FoodBanner = {
  id: string;
  imageUrl: string;
  active: boolean;
  order: number;
};

export default function FoodBannerCarousel() {
  const { width } = useWindowDimensions();
  const bannerHeight = Math.min(width * 0.45, 220); // ✅ responsive height

  const [banners, setBanners] = useState<FoodBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  const flatListRef = useRef<FlatList<FoodBanner>>(null);
  const currentIndex = useRef(0);

  /* 🔹 Load banners */
  useEffect(() => {
    const q = query(
      collection(db, "foodBanners"),
      where("active", "==", true),
      orderBy("order", "asc")
    );

    const unsub = onSnapshot(q, (snap) => {
      const list: FoodBanner[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as any),
      }));
      setBanners(list);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  /* 🔹 Auto scroll */
  useEffect(() => {
    if (banners.length <= 1) return;

    const timer = setInterval(() => {
      currentIndex.current = (currentIndex.current + 1) % banners.length;

      flatListRef.current?.scrollToIndex({
        index: currentIndex.current,
        animated: true,
      });

      setActiveIndex(currentIndex.current);
    }, 3500);

    return () => clearInterval(timer);
  }, [banners]);

  /* 🔹 Handle manual scroll */
  const onScroll = (e: any) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    setActiveIndex(index);
    currentIndex.current = index;
  };

  if (loading) {
    return (
      <View style={[styles.loader, { height: bannerHeight }]}>
        <ActivityIndicator size="small" color="#F97316" />
      </View>
    );
  }

  if (banners.length === 0) return null;

  return (
    <View style={styles.container}>
      {/* Heading */}
      <Text style={styles.heading}>Today’s Offers</Text>

      {/* Banner Carousel */}
      <FlatList
        ref={flatListRef}
        data={banners}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderItem={({ item }) => (
          <View style={[styles.bannerWrap, { width }]}>
            <Image
              source={{ uri: item.imageUrl }}
              style={[styles.banner, { height: bannerHeight }]}
            />
          </View>
        )}
      />

      {/* Pagination dots */}
      <View style={styles.dotsRow}>
        {banners.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i === activeIndex && styles.activeDot]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  heading: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  bannerWrap: {
    paddingHorizontal: 16,
  },
  banner: {
    width: "100%",
    borderRadius: 18,
    resizeMode: "cover",
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D1D5DB",
    marginHorizontal: 4,
  },
  activeDot: {
    width: 16,
    backgroundColor: "#F97316",
  },
  loader: {
    justifyContent: "center",
    alignItems: "center",
  },
});
