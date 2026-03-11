// screens/UserDashboard.tsx - ✅ IMAGE-ONLY CARDS + FAVORITES + RATINGS + NOTIFICATIONS!
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Animated,
  ScrollView,
  Dimensions,
  RefreshControl,
  SafeAreaView,
  Image,
  Alert,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { auth, db } from "../firebaseConfig";
import {
  doc,
  getDoc,
  getDocs,
  collection,
  onSnapshot,
  updateDoc,
  arrayUnion,
  arrayRemove,
  setDoc,
  query,
  where,
  orderBy,
  writeBatch,
} from "firebase/firestore";
import { useFoodCart } from "../contexts/FoodCartContext";
import { useGroceryCart } from "../contexts/GroceryCartContext";

import HomeHeader from "../components/HomeHeader";
import HomeBanner from "../components/HomeBanner";
import HomePromoBanners from "../components/HomePromoBanners";
import { BackHandler } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback } from "react";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type QuantityOption = {
  label: string;
  quantity: number;
  pricePerUnit: number;
};

type Product = {
  id: string;
  name: string;
  category: string;
  unit: "kg" | "ltr" | "piece" | "pack";
  stockPerUnit: number;
  imageUrl?: string;
  quantityOptions?: QuantityOption[];
  rating?: number;
  isTopProduct?: boolean; // ⭐ ADD THIS
  managerId: string;
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type: "order" | "promo" | "stock" | "delivery";
  read: boolean;
  createdAt: Date;
};

type SidebarItem = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  screen: string;
};

// 🔥 IMAGE-ONLY PRODUCT CARD w/ FAVORITES + RATINGS
const ProductCard: React.FC<{
  product: Product;
  onPress: () => void;
  isFavorite: boolean;
  onFavoriteToggle: () => void;
  onRatingPress: () => void;
}> = ({ product, onPress, isFavorite, onFavoriteToggle, onRatingPress }) => {
  const getDisplayPrice = () => {
    if (!product.quantityOptions?.length) {
      return "₹--";
    }

    // 1️⃣ Prefer exact 1 unit price (BEST)
    const exactUnit = product.quantityOptions.find((opt) => opt.quantity === 1);

    if (exactUnit) {
      return `₹${exactUnit.pricePerUnit}/${product.unit}`;
    }

    // 2️⃣ Fallback: calculate per unit price from any option
    const opt = product.quantityOptions[0];
    const perUnitPrice = opt.pricePerUnit / opt.quantity;

    return `₹${perUnitPrice.toFixed(0)}/${product.unit}`;
  };

  return (
    <TouchableOpacity
      style={styles.productCard}
      onPress={onPress}
      activeOpacity={0.9}
    >
      {/* Image - FULL CONTAINER, NO VISIBLE BORDER */}
      <Image
        source={
          product.imageUrl?.startsWith("http")
            ? { uri: product.imageUrl }
            : require("../assets/food-placeholder.png")
        }
        style={styles.productImage}
        resizeMode="cover"
      />

      {/* 🔥 TRANSPARENT HEART - TOP RIGHT */}
      <TouchableOpacity
        style={styles.heartButton}
        onPress={(e) => {
          e.stopPropagation();
          onFavoriteToggle();
        }}
      >
        <Ionicons
          name={isFavorite ? "heart" : "heart-outline"}
          size={22}
          color="#FF6B6B"
          style={styles.heartIcon}
        />
      </TouchableOpacity>

      {/* 🔥 STAR RATING - TOP LEFT */}
      <TouchableOpacity
        style={styles.ratingButton}
        onPress={(e) => {
          e.stopPropagation();
          onRatingPress();
        }}
      >
        <Ionicons name="star" size={20} color="#FFD700" />
        <Text style={styles.ratingText}>{product.rating || 0}</Text>
      </TouchableOpacity>

      {/* 🔥 NAME + PRICE OVERLAY - ON IMAGE */}
      <View style={styles.overlayBottom}>
        <Text style={styles.productNameOverlay} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={styles.productPriceOverlay}>{getDisplayPrice()}</Text>
      </View>
    </TouchableOpacity>
  );
};

const UserDashboard: React.FC<{ navigation: any }> = ({ navigation }) => {
  const [userName, setUserName] = useState("");
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [topProducts, setTopProducts] = useState<Product[]>([]);
  const [notificationsCount, setNotificationsCount] = useState(0);
  const [sidebarVisible, setSidebarVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [currentRatingProduct, setCurrentRatingProduct] =
    useState<Product | null>(null);
  const [tempRating, setTempRating] = useState(0);

  const sidebarAnim = useState(new Animated.Value(-300))[0];
  const user = auth.currentUser;

  // 🔥 CONTEXT-BASED CART COUNT
  const { totalItems: foodCount } = useFoodCart();
  const { totalItems: groceryCount } = useGroceryCart();
  const cartCount = foodCount + groceryCount;

  const sidebarItems: SidebarItem[] = [
    {
      id: "profile",
      icon: "person-outline",
      label: "Profile",
      screen: "Profile",
    },
    {
      id: "orders",
      icon: "receipt-outline",
      label: "My Orders",
      screen: "Orders",
    },
    {
      id: "track",
      icon: "navigate-outline",
      label: "Order Track",
      screen: "TrackList",
    },
    {
      id: "favourite",
      icon: "heart-outline",
      label: "Favourites",
      screen: "Favorites",
    },
    {
      id: "support",
      icon: "headset-outline",
      label: "Support",
      screen: "CustomerSupport",
    },
    {
      id: "settings",
      icon: "settings-outline",
      label: "Settings",
      screen: "Settings",
    },
  ];

  // 🔥 NOTIFICATIONS - Realtime unread count
  useEffect(() => {
    if (!user) return;

    const notificationsQuery = query(
      collection(db, `users/${user.uid}/userNotifications`),
      where("read", "==", false),
      orderBy("createdAt", "desc")
    );

    const unsub = onSnapshot(notificationsQuery, (snap) => {
      setNotificationsCount(snap.size);
    });

    return () => unsub();
  }, [user]);

  // 🔥 FAVORITES - Realtime sync
  useEffect(() => {
    if (!user) return;

    const favRef = doc(db, "users", user.uid);
    const unsub = onSnapshot(favRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        setFavorites(data.favorites || []);
      }
    });

    return () => unsub();
  }, [user]);
  useFocusEffect(
    React.useCallback(() => {
      const onBackPress = () => {
        Alert.alert("Exit App", "Do you want to exit the app?", [
          { text: "Cancel", style: "cancel" },
          { text: "Exit", onPress: () => BackHandler.exitApp() },
        ]);
        return true; // ⛔ block default behavior
      };

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress
      );

      return () => subscription.remove(); // ✅ CORRECT
    }, [])
  );

  const toggleFavorite = async (productId: string) => {
    if (!user) return;

    try {
      const userRef = doc(db, "users", user.uid);
      if (favorites.includes(productId)) {
        // Remove favorite
        await updateDoc(userRef, {
          favorites: arrayRemove(productId),
        });
      } else {
        // Add favorite
        await updateDoc(userRef, {
          favorites: arrayUnion(productId),
        });
      }
    } catch (error) {
      Alert.alert("Error", "Failed to update favorites");
    }
  };

  // 🔥 RATING - Show modal + save (FIXED: Proper rating system)
  const showRatingModal = (product: Product) => {
    setCurrentRatingProduct(product);
    setTempRating(product.rating || 0);
    setRatingModalVisible(true);
  };

  const saveRating = async () => {
    if (!user || !currentRatingProduct || tempRating === 0) return;

    try {
      const productRef = doc(db, "products", currentRatingProduct.id);
      await updateDoc(productRef, {
        [`ratings.${user.uid}`]: tempRating,
      });
      setRatingModalVisible(false);
      Alert.alert("Success", "Rating saved!");
    } catch (error) {
      Alert.alert("Error", "Failed to save rating");
    }
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            await auth.signOut();
          } catch (error) {
            Alert.alert("Logout failed", "Please try again.");
          }
        },
      },
    ]);
  };

  // User profile (unchanged)
  useEffect(() => {
    if (!user) return;

    const loadUserOnce = async () => {
      const snap = await getDoc(doc(db, "users", user.uid));
      if (snap.exists()) {
        const data = snap.data() as any;
        setUserName(data.name || "");
        setUserPhoto(data.photoUrl || null);
      }
    };

    loadUserOnce();

    const userRef = doc(db, "users", user.uid);
    const unsub = onSnapshot(userRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        setUserName(data.name || "");
        setUserPhoto(data.photoUrl || null);
      }
    });

    return () => unsub();
  }, [user]);

  // Realtime products (FIXED: Proper food/grocery separation + DEBUG)
  useEffect(() => {
    // TEMPORARY DEBUG: Remove active filter to see all products
    const productsQuery = collection(db, "products");
    // const productsQuery = query(
    //   collection(db, 'products'),
    //   where('active', '==', true)
    // );

    const unsub = onSnapshot(productsQuery, (snap) => {
      const list: Product[] = snap.docs
        .map((d) => {
          const data = d.data() as any;

          const isFood = data.category === "food";
          const isAvailable = isFood
            ? data.available === true
            : (data.stockPerUnit ?? 0) > 0;

          if (!isAvailable) {
            return null;
          }

          // Calculate average rating
          const ratings = data.ratings || {};
          const ratingValues = Object.values(ratings) as number[];
          const averageRating =
            ratingValues.length > 0
              ? ratingValues.reduce((sum, rating) => sum + rating, 0) /
                ratingValues.length
              : 0;

          const product = {
            id: d.id,
            name: data.name,
            category: (data.category || "").toLowerCase(),
            unit: (data.unit as Product["unit"]) ?? "kg",
            stockPerUnit: data.stockPerUnit ?? 0,
            imageUrl: data.imageUrl || data.imageUri || "",
            quantityOptions: data.quantityOptions || [],
            rating: Math.round(averageRating * 10) / 10, // Round to 1 decimal
            isTopProduct: data.isTopProduct ?? false,
            managerId: data.managerId ?? "",
          };

          return product;
        })
        .filter(Boolean) as Product[];

      setProducts(list);
      setTopProducts(list.filter((p) => p.isTopProduct));
    });

    return () => unsub();
  }, []);

  const toggleSidebar = () => {
    if (sidebarVisible) {
      Animated.timing(sidebarAnim, {
        toValue: -320,
        duration: 260,
        useNativeDriver: true,
      }).start(() => setSidebarVisible(false));
    } else {
      setSidebarVisible(true);
      Animated.timing(sidebarAnim, {
        toValue: 0,
        duration: 260,
        useNativeDriver: true,
      }).start();
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  const handleProductPress = (product: Product) => {
    if (product.category === "food") {
      navigation.navigate("Food", {
        screen: "FoodHome",
        params: { productId: product.id },
      });

      return;
    }

    navigation.navigate("ProductDetail", {
      product: {
        ...product,
        managerId: product.managerId, // ✅ REQUIRED
        itemType: "grocery",
      },
    });
  };

  // 🔥 NOTIFICATIONS - Navigate to notifications screen
  const handleNotificationsPress = async () => {
    if (!user) return;

    const q = query(
      collection(db, `users/${user.uid}/userNotifications`),
      where("read", "==", false)
    );

    const snap = await getDocs(q);

    const batch = writeBatch(db);
    snap.forEach((docSnap: any) => {
      batch.update(docSnap.ref, { read: true });
    });

    await batch.commit();
    navigation.navigate("Notifications");
  };

  const navigateToScreen = (screen: string) => {
    navigation.navigate(screen as any);
    toggleSidebar();
  };

  // 🔥 PERFECT 2-COLUMN GRID
  const renderProducts = ({ item }: { item: Product }) => (
    <ProductCard
      product={item}
      onPress={() => handleProductPress(item)}
      isFavorite={favorites.includes(item.id)}
      onFavoriteToggle={() => toggleFavorite(item.id)}
      onRatingPress={() => showRatingModal(item)}
    />
  );

  return (
    <SafeAreaView style={styles.root}>
      {/* Sidebar overlay (unchanged) */}
      {sidebarVisible && (
        <Animated.View
          style={[
            styles.sidebarOverlay,
            {
              opacity: sidebarAnim.interpolate({
                inputRange: [-320, 0],
                outputRange: [0, 1],
              }),
            },
          ]}
          pointerEvents={sidebarVisible ? "auto" : "none"}
        >
          <TouchableOpacity
            style={styles.overlayTouchable}
            onPress={toggleSidebar}
          />
        </Animated.View>
      )}

      {/* Sidebar (ENHANCED WITH NOTIFICATION BADGE) */}
      <Animated.View
        style={[styles.sidebar, { transform: [{ translateX: sidebarAnim }] }]}
      >
        <View style={styles.sidebarHeader}>
          <TouchableOpacity style={styles.sidebarClose} onPress={toggleSidebar}>
            <Ionicons name="close-outline" size={24} color="#111827" />
          </TouchableOpacity>

          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              {userPhoto ? (
                <Image
                  source={{ uri: userPhoto }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons name="person" size={32} color="#FFFFFF" />
              )}
            </View>
            <Text style={styles.userName}>{userName || "Welcome back"}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
          </View>
        </View>

        <FlatList
          data={sidebarItems}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.sidebarListContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.sidebarItem}
              onPress={() => navigateToScreen(item.screen)}
            >
              <Ionicons name={item.icon} size={22} color="#92400E" />
              <Text style={styles.sidebarLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={18} color="#FED7AA" />
            </TouchableOpacity>
          )}
        />

        <View style={styles.logoutSection}>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={22} color="#EF4444" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {/* 🔒 FIXED HEADER */}
      <HomeHeader
        onMenuPress={toggleSidebar}
        onNotificationsPress={handleNotificationsPress}
        notificationCount={notificationsCount}
      />

      {/* 📜 SCROLLING CONTENT ONLY */}
      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#F97316"]}
              tintColor="#F97316"
              progressBackgroundColor="#FFF7ED"
            />
          }
        >
          <HomePromoBanners />

          {/* Search */}
          <View style={styles.searchContainer}>
            <TouchableOpacity
              style={styles.searchInner}
              activeOpacity={0.85}
              onPress={() => navigation.navigate("Search")}
            >
              <Ionicons name="search-outline" size={20} color="#92400E" />
              <Text style={styles.searchPlaceholder}>
                Search products, categories...
              </Text>
            </TouchableOpacity>
          </View>

          {/* TOP PRODUCTS */}
          {topProducts.length > 0 && (
            <>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Top Products ⭐</Text>
              </View>

              <FlatList
                data={topProducts}
                keyExtractor={(item) => item.id}
                numColumns={2}
                columnWrapperStyle={styles.productsRow}
                contentContainerStyle={styles.productsContainer}
                renderItem={renderProducts}
                scrollEnabled={false} // 🔴 IMPORTANT
              />
            </>
          )}

          {/* ALL PRODUCTS */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Featured Products</Text>
          </View>

          <FlatList
            data={products}
            keyExtractor={(item) => item.id}
            numColumns={2}
            columnWrapperStyle={styles.productsRow}
            contentContainerStyle={styles.productsContainer}
            renderItem={renderProducts}
            scrollEnabled={false} // 🔴 IMPORTANT
          />
        </ScrollView>
      </View>

      {/* 🔥 RATING MODAL */}
      <Modal
        visible={ratingModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRatingModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.ratingModal}>
            <Text style={styles.modalTitle}>{currentRatingProduct?.name}</Text>
            <View style={styles.starsContainer}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setTempRating(star)}
                  style={styles.starButton}
                >
                  <Ionicons
                    name={tempRating >= star ? "star" : "star-outline"}
                    size={32}
                    color="#FFD700"
                  />
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setRatingModalVisible(false)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveButton} onPress={saveRating}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

/* ---------------- STYLES ---------------- */
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFF7ED" },
  container: { flex: 1, backgroundColor: "#FFF7ED" },
  scrollContent: { paddingBottom: 24 },
  headerContainer: { paddingHorizontal: 16, paddingBottom: 8 },

  // Banner (unchanged)
  bannerWrapper: { marginTop: 4, marginBottom: 8 },
  bannerPage: { width: SCREEN_WIDTH },
  bannerImage: { width: "100%", height: 160, borderRadius: 18 },
  bannerDotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
    paddingHorizontal: 16,
  },
  bannerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FED7AA",
    marginHorizontal: 4,
  },
  bannerDotActive: { width: 20, backgroundColor: "#F97316" },

  // Search (unchanged)
  searchContainer: { paddingHorizontal: 16, marginTop: 8, marginBottom: 12 },
  searchInner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    height: 50,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: "#FED7AA",
    shadowColor: "#92400E",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 4,
  },
  searchPlaceholder: {
    marginLeft: 10,
    fontSize: 14,
    color: "#9CA3AF",
    fontWeight: "500",
  },

  // Categories (unchanged)
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 20, fontWeight: "800", color: "#111827" },

  // 🔥 IMAGE-ONLY PERFECT SQUARE CARDS
  productsContainer: { paddingHorizontal: 12, paddingBottom: 24 },
  productsRow: { justifyContent: "space-between" },
  productCard: {
    width: (SCREEN_WIDTH - 32 - 8) / 2, // Perfect 2-column
    height: 180,
    marginBottom: 12,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#92400E",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 8,
    // NO BACKGROUND - IMAGE ONLY!
  },
  productImage: {
    width: "100%",
    height: "100%",
    // FULL IMAGE, NO CONTAINER VISIBLE
  },
  heartButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  heartIcon: {
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
  },
  ratingButton: {
    position: "absolute",
    top: 8,
    left: 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  ratingText: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: "700",
    color: "#111827",
  },
  overlayBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.7)",
    padding: 10,
  },
  productNameOverlay: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 2,
  },
  productPriceOverlay: {
    color: "#F97316",
    fontSize: 12,
    fontWeight: "900",
  },

  // Sidebar styles (unchanged - working perfectly)
  sidebarOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  overlayTouchable: { flex: 1, backgroundColor: "rgba(15,23,42,0.6)" },
  sidebar: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    width: 300,
    backgroundColor: "#FFFFFF",
    zIndex: 1001,
    shadowColor: "#92400E",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 12,
  },
  sidebarHeader: {
    padding: 24,
    paddingTop: 70,
    borderBottomWidth: 1,
    borderBottomColor: "#FED7AA",
    backgroundColor: "#FFF7ED",
  },
  sidebarClose: {
    position: "absolute",
    top: 20,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  userInfo: { alignItems: "center", marginTop: 20 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#F97316",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarImage: { width: "100%", height: "100%", borderRadius: 36 },
  userName: {
    fontSize: 20,
    fontWeight: "900",
    color: "#111827",
    marginBottom: 4,
  },
  userEmail: { fontSize: 13, color: "#6B7280", fontWeight: "600" },
  sidebarListContent: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexGrow: 1,
  },
  sidebarItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    marginBottom: 8,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  sidebarLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
    marginLeft: 14,
  },
  logoutSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: "#FED7AA",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  logoutText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#DC2626",
    marginLeft: 14,
  },

  // 🔥 RATING MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  ratingModal: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 20 },
    shadowRadius: 24,
    elevation: 12,
    maxWidth: "90%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 20,
    textAlign: "center",
  },
  starsContainer: {
    flexDirection: "row",
    marginBottom: 24,
  },
  starButton: {
    marginHorizontal: 4,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    alignItems: "center",
  },
  cancelText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6B7280",
  },
  saveButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: "#F97316",
    borderRadius: 12,
    alignItems: "center",
  },
  saveText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
  },
});

export default UserDashboard;
