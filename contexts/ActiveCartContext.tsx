import React, { createContext, useContext, useState } from "react";

type CartType = "food" | "grocery" | null;

type ActiveCartContextType = {
  activeCartType: CartType;
  setActiveCartType: (type: CartType) => void;
  clearActiveCart: () => void;
};

const ActiveCartContext = createContext<ActiveCartContextType | undefined>(
  undefined
);

export const ActiveCartProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  // You can change 'null' to 'grocery' if you want grocery as default
  const [activeCartType, setActiveCartType] = useState<CartType>("grocery");

  const clearActiveCart = () => {
    setActiveCartType(null);
  };

  return (
    <ActiveCartContext.Provider
      value={{
        activeCartType,
        setActiveCartType,
        clearActiveCart,
      }}
    >
      {children}
    </ActiveCartContext.Provider>
  );
};

export const useActiveCart = () => {
  const ctx = useContext(ActiveCartContext);
  if (!ctx) {
    throw new Error("useActiveCart must be used inside ActiveCartProvider");
  }
  return ctx;
};
